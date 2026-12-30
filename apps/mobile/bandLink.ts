// The connection with the band (maestro §3.1): one at a time, and the permanent link that holds it (ADR 0014).

import { HuaweiLink, DATA_SYNC_CONFIG_ID, DATA_SYNC_SERVICE_ID, goalRequest, type GoalKind, DEVICE_CONFIG_SERVICE_ID, readBatteryPercent, tlvValue, type Capabilities, type WeatherReport } from '@fit-tracker/protocols/huawei';
import { errorText, type BandReading } from '@fit-tracker/storage';

import { readSetting, writeSetting } from './localDatabase';
import { AUTOMATIC_KEY, answerBandRequests, authTokenKey, bandDevice, hasPermissions, openSession, pairedBand, readOnLink, reportPairing, requestPermissions, saveGoals, setupNow } from './band';
import { log } from './log';
import { fetchWeather, forgetWeatherPush, pushWeather, weatherIfDue } from './weather';
import { checkAlerts } from './weatherAlerts';
import { HuaweiBle, androidBleTransport, nativeCipher, nativeRandomBytes, secureStore } from './modules/huawei-ble';

let inUse = false;

/**
 * Connects, runs the step and always disconnects. One at a time: a second one would cut the first. The permanent link
 * is paused meanwhile and comes back after (pairing, configuration, calibration, Diagnóstico).
 */
export async function withBand<T>(address: string, step: (link: HuaweiLink, mtu: number) => Promise<T>): Promise<T> {
  if (!holding) return connectAndRun(address, step);
  await stopHolding();
  try {
    return await connectAndRun(address, step);
  } finally {
    void startPermanentLink().catch((failure: unknown) => log(`Conexión permanente: ${errorText(failure)}`, { error: true }));
  }
}

async function connectAndRun<T>(address: string, step: (link: HuaweiLink, mtu: number) => Promise<T>): Promise<T> {
  if (inUse) throw new Error('La pulsera ya se está usando');
  inUse = true;
  const link = new HuaweiLink(androidBleTransport, { cipher: nativeCipher, randomBytes: nativeRandomBytes });
  try {
    return await step(link, await HuaweiBle.connect(address));
  } finally {
    link.close();
    HuaweiBle.disconnect();
    inUse = false;
  }
}

/** Pairs a band that was just reset by hand: the person accepts on the band within 30 s. */
export const bindBand = (address: string) =>
  withBand(address, async (link) => {
    const caps = await openSession(link, address, true);
    // Before the permanent link comes back, so its first reading already sends the weather (band-live-link 3.1).
    await forgetWeatherPush();
    return caps;
  });

/**
 * Local only (change band-unpair): deletes the session key, so the app stops reading the band. The device row stays,
 * because what was read still uploads with its id; nothing is written to the band.
 */
export async function unpairBand(): Promise<void> {
  await stopHolding();
  const device = await bandDevice();
  if (device) await secureStore.delete(authTokenKey(device.address));
  // Re-pairing needs a reset, which turns every automatic measurement off.
  await writeSetting(AUTOMATIC_KEY, {});
  log('Pulsera desvinculada en este teléfono');
  await reportPairing(false);
}

/** One reading of the band already paired with this phone, without scanning for it. `ask` shows the permission dialog. */
export async function readPairedBand(ask = true): Promise<BandReading> {
  const device = await pairedBand();
  if (!device) throw new Error('Todavía no hay una pulsera vinculada. Vinculala desde el diagnóstico.');
  if (!(await (ask ? requestPermissions() : hasPermissions()))) throw new Error('Falta el permiso de Bluetooth');
  // The forecast is fetched before connecting; undefined when off, not due or unavailable.
  const weather = await weatherIfDue();
  // Alerts need only the network: checked alongside the reading, never failing it.
  const alerts = checkAlerts();
  try {
    return await readWithBand(device.address, weather);
  } finally {
    await alerts;
  }
}

/** With the permanent link on, the reading goes through it; a link that is reconnecting is woken and reads on connecting. */
function readWithBand(address: string, weather: WeatherReport | undefined): Promise<BandReading> {
  if (holding) {
    if (!held) {
      holding.wake();
      return Promise.reject(new Error('La conexión permanente está reconectando: lee al conectarse'));
    }
    return readHeld(weather);
  }
  return withBand(address, async (link) => readOnLink(link, address, await openSession(link, address), weather));
}

// Permanent link (change band-live-link, ADR 0014): on by default, a switch in Pulsera goes back to a connection every
// 15 min. While held, readings (the 15 min task, "Actualizar") go through it: `held` is the connected link.
let holding: { stop: () => Promise<void>; wake: () => void } | undefined;
let held: { link: HuaweiLink; caps: Capabilities; address: string } | undefined;
let heldReading: Promise<BandReading> | undefined;
// ponytail: the last wear status lives in memory; after the app restarts, putting the band on before it is ever taken
// off shows "in progress" once. Store it if that happens often.
let wearState: number | undefined;

export const isHolding = () => holding !== undefined;
/** True while the permanent link has the band connected and set up. */
export const isLinked = () => held !== undefined;

/** One reading at a time over the held link: a second request while one runs gets the same one. */
function readHeld(weather?: WeatherReport): Promise<BandReading> {
  if (!held) return Promise.reject(new Error('La pulsera no está conectada'));
  const { link, address, caps } = held;
  heldReading ??= readOnLink(link, address, caps, weather).finally(() => (heldReading = undefined));
  return heldReading;
}

const PERMANENT_KEY = 'band.permanentLink';
/** On unless turned off in Pulsera. */
export const permanentLinkOn = async () => (await readSetting<boolean>(PERMANENT_KEY)) ?? true;
export async function setPermanentLink(on: boolean): Promise<void> {
  await writeSetting(PERMANENT_KEY, on);
  if (on) await startPermanentLink();
  else await stopHolding();
}

let starting: Promise<void> | undefined;

/**
 * At app start, on return and after any other use of the band: the permanent link if it is on, the band is paired and
 * Bluetooth is allowed. One start at a time (opening the app fires two at once).
 */
export function startPermanentLink(): Promise<void> {
  starting ??= (async () => {
    const device = await pairedBand();
    if (!holding && device && (await permanentLinkOn()) && (await hasPermissions())) startHolding(device.address);
  })().finally(() => (starting = undefined));
  return starting;
}

/** Opens the paired band and keeps it open, reconnecting 30 s after a drop, until stopHolding(). */
function startHolding(address: string): void {
  let stopped = false;
  let wake = () => {};
  let ended: Promise<void> = Promise.resolve();
  holding = { stop: () => ((stopped = true), wake(), ended), wake: () => wake() };
  HuaweiBle.startKeepAlive();
  log('Conexión permanente: encendida');
  ended = (async () => {
    while (!stopped) {
      const weather = await weatherIfDue();
      try {
        await connectAndRun(address, async (link) => {
          const caps = await openSession(link, address);
          // Gadgetbridge's post-auth setup on every connection, as Gadgetbridge does (time, account, agreements, setup and
          // connect status). With only 0x01/0x35, ~25 s after connecting the band asked a permission (0x01/0x38) and then
          // rejected every request with 100004, music state included, so it kept asking ~9 times a second (29/12).
          const setup = await setupNow(link, caps);
          log(`Conexión permanente: configuración ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
          // As Gadgetbridge answers: a bare ack makes the band ask again ~10 times a second (29/12). Weather gets the
          // full forecast (at most once a minute) and music its state (see below), so a band that keeps asking is not
          // answered in a loop.
          let forecast = weather;
          let weatherAnswered = 0;
          const { seen, stop } = answerBandRequests(link, () => {
            if (Date.now() - weatherAnswered < 60_000) return;
            weatherAnswered = Date.now();
            void (async () => {
              forecast ??= await fetchWeather();
              if (forecast) await pushWeather(link, caps, forecast);
            })().catch((failure: unknown) => log(`Clima sin enviar: ${errorText(failure)}`));
          });
          // Music (Gadgetbridge HuaweiMusicManager / AsynchronousResponse): the band asks for the state (0x25/0x01) and
          // sends buttons and volume (0x25/0x03); each gets an ack, then the state (0x25/0x02). Music starting or
          // stopping on the phone sends the state too (onMusicChange). Without notification access there is no title:
          // only whether something plays and the volume.
          const ok = Uint8Array.of(0x00, 0x01, 0x86, 0xa0);
          const sendMusicState = (pressed?: number) => {
            const { playing, volume, maxVolume } = HuaweiBle.musicState();
            // android.media.session.PlaybackState: 2 paused, 3 playing. A press is not reflected yet when this runs.
            const state = pressed === 1 ? 3 : pressed === 2 ? 2 : playing ? 3 : 2;
            const info = [
              { tag: 0x01, value: tlvValue.string('') },
              { tag: 0x02, value: tlvValue.string('') },
              { tag: 0x03, value: tlvValue.u8(state) },
              { tag: 0x04, value: tlvValue.u8(maxVolume) },
              { tag: 0x05, value: tlvValue.u8(volume) },
            ];
            link.send({ serviceId: 0x25, commandId: 0x02, tlv: info, sliced: true }).catch(() => undefined);
          };
          const musicChange = HuaweiBle.addListener('onMusicChange', ({ playing }) => {
            log(`Música: ${playing ? 'suena' : 'paró'} en el teléfono`);
            sendMusicState();
          });
          // android.view.KeyEvent: play 126, pause 127, previous 88, next 87.
          const MEDIA_KEYS: Record<number, number> = { 1: 126, 2: 127, 3: 88, 4: 87 };
          let musicAnswered = 0;
          const stopMusic = link.onUnsolicited((m) => {
            if (m.serviceId !== 0x25 || m.kind !== 'tlv') return;
            if (m.commandId === 0x01) {
              // Each time the music screen opens the band asks and waits: only a burst is cut, not the next opening.
              if (Date.now() - musicAnswered < 2_000) return;
              musicAnswered = Date.now();
              sendMusicState();
            } else if (m.commandId === 0x03) {
              const button = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              const volume = m.tlv.find((e) => e.tag === 0x02)?.value.at(-1);
              // Neither a button nor a volume: no answer. Answering it made the band send it again ~3 times a second.
              if (button === undefined && volume === undefined) return;
              if (button !== undefined && MEDIA_KEYS[button]) HuaweiBle.mediaKey(MEDIA_KEYS[button]);
              else if (button === 5 || button === 6) HuaweiBle.adjustMusicVolume(button === 5);
              if (volume !== undefined) HuaweiBle.setMusicVolume(volume);
              // 100 = left the music screen: no answer, as Gadgetbridge.
              if (button === 100 && volume === undefined) return;
              link.send({ serviceId: 0x25, commandId: 0x03, tlv: [{ tag: 0x7f, value: ok }], sliced: true }).catch(() => undefined);
              // No 100 ms wait as Gadgetbridge: JS timers stall in the background (a 100 ms one ran 5 min late).
              sendMusicState(button);
            }
          });
          const readNow = () => void readHeld().catch((failure: unknown) => log(`Lectura: ${errorText(failure)}`, { error: true }));
          // Workouts (band-live-workout). The band lists one only once it ends. It signals a start with 0x01/0x3D 01:02
          // and an end with 0x07/0x0F (29/12): the start shows "in progress" with a chronometer, the end reads the band,
          // and the reading turns it into the summary.
          const stopWorkouts = link.onUnsolicited((m) => {
            if (m.kind !== 'tlv') return;
            if (m.serviceId === DEVICE_CONFIG_SERVICE_ID && m.commandId === 0x3d) {
              // The wear status (WearStatus): 01 off, 02 on. Starting a workout sends 02 again while worn, so 02 right
              // after 01 is the band put on, not a workout (band-live-workout 4.4, 30/12).
              const state = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              const before = wearState;
              wearState = state;
              if (state === 0x01) return log(`Pulsera: sin poner (01/3d)${HuaweiBle.cancelWorkoutInProgress() ? ', ejercicio en curso quitado' : ''}`);
              if (state !== 0x02) return log(`Pulsera: estado ${state ?? '—'} (01/3d)`);
              if (before === 0x01) return log('Pulsera: puesta (01/3d), sin ejercicio');
              const shown = HuaweiBle.workoutNotification('Ejercicio en curso', `Desde las ${new Date().toTimeString().slice(0, 5)}`, Date.now());
              log(`Ejercicio empezado${shown ? '' : ': sin permiso de notificaciones'}`);
            } else if (m.serviceId === 0x07 && m.commandId === 0x0f) {
              // 01:08 came at a workout's end, 01:03 after goals changed on the band (29/12), which the 0x37 push
              // already brings: no reading for it. Any other value still reads, since it may be new data.
              const kind = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              if (kind === 0x03) return log('Pulsera: objetivos cambiados (07/0f 01:03), sin lectura');
              readNow();
            }
          });
          held = { link, caps, address };
          log('Conexión permanente: conectada');
          // Reconnecting also catches up: what the band recorded while apart is read now, with the weather if due.
          void readHeld(weather).catch((failure: unknown) => log(`Lectura: ${errorText(failure)}`, { error: true }));
          const since = Date.now();
          // Until the band drops the link or stopHolding() is called.
          await new Promise<void>((resolve) => {
            const subscription = HuaweiBle.addListener('onDisconnect', () => done());
            const done = () => (subscription.remove(), resolve());
            wake = done;
            if (stopped) done();
          });
          held = undefined;
          stop();
          stopMusic();
          musicChange.remove();
          stopWorkouts();
          const pushes = [...seen].map(([key, { n }]) => `${key}×${n}`).join(' ') || 'nada';
          const after = stopped ? await readBatteryPercent(link.exchange).catch(() => undefined) : undefined;
          log(`Conexión permanente: ${stopped ? 'cortada a pedido' : 'se cortó'} después de ${Math.round((Date.now() - since) / 60_000)} min; la pulsera mandó: ${pushes}${after === undefined ? '' : `; batería ${after} %`}`);
        });
      } catch (failure) {
        log(`Conexión permanente: ${errorText(failure)}`, { error: true });
      }
      // ponytail: a JS timer, which stalls in the background (29/12); the 15 min reading wakes it (readWithBand), so
      // a lost link is back within 15 min at worst. A native timer if that proves too slow.
      if (!stopped) await new Promise<void>((resolve) => ((wake = resolve), setTimeout(resolve, 30_000)));
    }
    HuaweiBle.stopKeepAlive();
    holding = undefined;
    log('Conexión permanente: apagada');
  })();
}

/** Resolves once the link is closed and the band free. */
export const stopHolding = async () => holding?.stop();

/**
 * Sets one goal (steps, kcal, minutes or hours) over the permanent link. The band does not answer (29/12, as Gadgetbridge
 * expects), so it is sent without waiting. It cannot be asked for them either: a configAction 2 query went unanswered.
 */
export async function setGoal(kind: GoalKind, value: number): Promise<void> {
  if (!held) throw new Error('La pulsera no está conectada: activá la conexión permanente y esperá a que conecte');
  await held.link.send({ serviceId: DATA_SYNC_SERVICE_ID, commandId: DATA_SYNC_CONFIG_ID, tlv: goalRequest(kind, value), sliced: true });
  await saveGoals([{ kind, value }]);
}
