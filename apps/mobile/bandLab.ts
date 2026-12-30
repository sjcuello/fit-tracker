// Diagnóstico experiments that write to the band: stress off, the RR test and the accelerometer (raw-signals-lab).

import { HuaweiLink, AUTOMATIC_STRESS_ID, measureRri, parseRriData, RRI_DATA_ID, RRI_TEST_SERVICE_ID, setAutomaticStress, STRESS_SERVICE_ID, readBatteryPercent, supportsCommand, type Capabilities, type Tlv } from '@fit-tracker/protocols/huawei';
import { errorText } from '@fit-tracker/storage';

import { writeSetting } from './localDatabase';
import { AUTOMATIC_KEY, answer, answerBandRequests, describe, emotionCapable, hex, setupNow, storedAutomatic } from './band';
import { log } from './log';
import { fetchWeather, pushWeather } from './weather';

/** Configuration write: turns automatic stress off. */
export async function disableStress(link: HuaweiLink, caps: Capabilities): Promise<void> {
  if (!supportsCommand(caps, STRESS_SERVICE_ID, AUTOMATIC_STRESS_ID)) {
    log('Estrés: la pulsera no declara los comandos, no se escribió nada');
    return;
  }
  const result = await setAutomaticStress(link, undefined, emotionCapable(caps));
  log(`Estrés automático desactivado: emotion ${answer(result.emotionAnswered)}, estrés ${answer(result.stressAnswered)}`);
  const { stress: _off, ...rest } = await storedAutomatic();
  await writeSetting(AUTOMATIC_KEY, rest);
}

const RRI_REOPEN_MS = 180_000;

/** What the RR stream gave in one window (raw-signals-lab R1/R2). */
const describeRri = (samples: { rri: number; sqi: number; at: number }[], pushes: number[], from: number, until: number) => {
  const valid = samples.filter((s) => s.sqi > 0);
  // Whole minutes only: the few ms the closing takes are not a minute without signal.
  const minutes = Math.max(1, Math.floor((until - from) / 60_000));
  const perMinute = Array.from({ length: minutes }, (_, i) => valid.filter((s) => Math.floor((s.at - from) / 60_000) === i).length);
  const sqi = new Map<number, number>();
  for (const s of samples) sqi.set(s.sqi, (sqi.get(s.sqi) ?? 0) + 1);
  const edges = [from, ...pushes, until];
  const gaps = edges.slice(1).map((t, i) => t - edges[i]).filter((g) => g > 3000);
  const clock = (t: number) => new Date(t).toLocaleTimeString('es-AR');
  log(`RR: ${valid.length} válidos de ${samples.length}, en ${pushes.length} paquetes`, {
    detail: [
      `por minuto: ${perMinute.join(' ')}`,
      `SQI: ${[...sqi].sort(([a], [b]) => a - b).map(([q, n]) => `${q}×${n}`).join(' ')}`,
      `huecos de más de 3 s: ${gaps.length}${gaps.length ? `, el mayor ${Math.round(Math.max(...gaps) / 1000)} s` : ''}`,
      `primer paquete ${pushes[0] ? clock(pushes[0]) : '—'}, último ${pushes.at(-1) ? clock(pushes.at(-1)!) : '—'}, cierre ${clock(until)}`,
      `RR (ms) primeros: ${valid.slice(0, 12).map((s) => s.rri).join(' ')}`,
    ],
  });
};

/**
 * Raw-signals lab, opt-in (R1/R2): opens the RR stream for `ms` (the same write as the stress calibration) and logs
 * coverage, SQI, gaps and battery; with `baselineMs`, then stays connected without the stream to compare the battery.
 */
export async function rriTest(
  link: HuaweiLink,
  caps: Capabilities,
  ms: number,
  baselineMs: number,
  onPhase: (title: string, until: number) => void,
) {
  if (!supportsCommand(caps, RRI_TEST_SERVICE_ID, 0x01)) return log('RRI: la pulsera no declara el comando, no se envió nada');
  // An ack makes the band ask for the weather several times a second during the stream; the weather itself stops it
  // (raw-signals-lab 1.4). Not in the 60 s stress calibration: the send pauses the RR for about a minute.
  const report = await fetchWeather();
  let weatherSends = 0;
  let lastWeather = 0;
  const sendWeather = () => {
    // At most one send a minute: the requests come several times a second.
    if (!report || Date.now() - lastWeather < 60_000) return;
    lastWeather = Date.now();
    weatherSends++;
    void pushWeather(link, caps, report).catch((e: unknown) => log(`Clima sin enviar: ${errorText(e)}`, { error: true }));
  };
  const battery = async (when: string) =>
    log(`Batería ${when}: ${await readBatteryPercent(link.exchange).then((p) => `${p ?? '?'} %`, (e: unknown) => `sin leer (${errorText(e)})`)}`);
  const setup = await setupNow(link, caps);
  log(`Configuración: ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
  await battery('antes');
  const samples: { rri: number; sqi: number; at: number }[] = [];
  const pushes: number[] = [];
  // Without a forecast the band gets the ack, as before.
  const { seen, stop } = answerBandRequests(link, report ? sendWeather : undefined);
  const stopRri = link.onUnsolicited((m) => {
    if (m.serviceId !== RRI_TEST_SERVICE_ID || m.commandId !== RRI_DATA_ID || m.kind !== 'tlv') return;
    const at = Date.now();
    pushes.push(at);
    samples.push(...parseRriData(m.tlv).map((s) => ({ ...s, at })));
  });
  const from = Date.now();
  onPhase('Prueba RRI: midiendo', from + ms);
  let opens = 0;
  try {
    // The band ends the stream by itself after ~3 min 20 s (R1, 21/12): reopen it every 3 min.
    while (Date.now() - from < ms) {
      opens++;
      await measureRri(link, Math.min(RRI_REOPEN_MS, ms - (Date.now() - from)));
    }
  } finally {
    stopRri();
    stop();
  }
  const until = Date.now();
  describeRri(samples, pushes, from, until);
  const others = [...seen].filter(([k]) => k !== `${hex(RRI_TEST_SERVICE_ID)}/${hex(RRI_DATA_ID)}`);
  if (report) log(`Clima enviado como respuesta: ${weatherSends} ${weatherSends === 1 ? 'vez' : 'veces'}`);
  log(`Aperturas: ${opens}. Otros paquetes de la pulsera: ${others.map(([k, { n }]) => `${k}×${n}`).join(' ') || 'ninguno'}`, {
    detail: others.map(([k, { first }]) => `${k} primero: ${first}`),
  });
  await battery('después del stream');
  if (!baselineMs) return;
  onPhase('Prueba RRI: línea base sin stream', Date.now() + baselineMs);
  await new Promise((resolve) => setTimeout(resolve, baselineMs));
  await battery('después de la línea base');
}

const DVLITE_SERVICE_ID = 0x30;
const DVLITE_DATA_ID = 0x01;
const DVLITE_CONTROL_ID = 0x02;
const ACCELEROMETER = 33;
/** MID; HIGH is unknown for the accelerometer (raw-signals-lab design). */
const DVLITE_RATE_MID = 2;
/** m/s² per LSB as Band 9 reports it (SAA DvLiteSensor.java); unverified on Band 10. */
const BAND9_ACC_SCALE = 0.0023928226;

// ponytail: inline until A1 passes; then port DvLiteSensor to packages/protocols with tests (raw-signals-lab design).
/** DMSDP SET_PARAMETER as SAA sends it: TLV 0x01 = 00 02 + ASCII text ending in \0. */
function dvLiteControl(sensorId: number, seq: number, method: 'ENABLE' | 'DISABLE'): Tlv {
  const body = `msdp_trigger_method: ${method}`;
  const text =
    `SET_PARAMETER * DMSDP/1.0\r\nServiceType: 2048\r\nDataSessionID: ${sensorId}\r\nCSeq: ${seq}\r\nDataVersion: 2\r\n` +
    `Rate: ${DVLITE_RATE_MID}\r\nContent-Type: text/parameters\r\nContent-Length: ${body.length}\r\n\r\n${body}\0`;
  return [{ tag: 0x01, value: Uint8Array.from([0x00, 0x02, ...Array.from(text, (c) => c.charCodeAt(0))]) }];
}

/**
 * Raw-signals lab A1, opt-in: turns the accelerometer on for `ms` (a new write path, DvLite 0x30/0x02) and off in
 * `finally`, then waits 5 s to see that the stream stops. Logs replies, rate, scale and the dominant axis every 10 s.
 */
export async function accelerometerTest(link: HuaweiLink, ms: number, onPhase: (title: string, until: number) => void, cycleMs = 0) {
  const pushes: { at: number; counter: number; epoch: number; xyz: number[]; length: number }[] = [];
  const raw: string[] = [];
  const replies: string[] = [];
  let afterOff = 0;
  let off = false;
  let seq = 1;
  const reEnables: number[] = [];
  const stop = link.onUnsolicited((m) => {
    if (m.serviceId !== DVLITE_SERVICE_ID) return;
    if (m.commandId !== DVLITE_DATA_ID || m.kind !== 'tlv') {
      const body = m.kind === 'tlv' ? describe(m.tlv) : `raw ${m.payload.length}`;
      return void replies.push(`${hex(m.serviceId)}/${hex(m.commandId)} ${body.slice(0, 120)}`);
    }
    const value = m.tlv.find((e) => e.tag === 0x01)?.value;
    if (!value || value.length < 17 + 6 || value[0] !== ACCELEROMETER) return;
    if (off) return void afterOff++;
    // The Band 9 layout is unverified on Band 10: keep the first packets as they came.
    if (raw.length < 3) raw.push(`${value.length} B: ${Array.from(value.slice(0, 48), hex).join('')}`);
    const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
    const u64 = (at: number) => view.getUint32(at) * 2 ** 32 + view.getUint32(at + 4);
    const xyz: number[] = [];
    for (let at = 17; at + 6 <= value.length; at += 6) xyz.push(view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true));
    pushes.push({ at: Date.now(), counter: u64(1), epoch: u64(9), xyz, length: value.length });
  });
  const answers = answerBandRequests(link);
  const from = Date.now();
  try {
    await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'ENABLE'), sliced: true });
    log('Acelerómetro: ENABLE enviado. Dejá la pulsera quieta sobre la mesa y girala 90° a los 30 s');
    onPhase('Acelerómetro: midiendo', from + ms);
    // SAA re-enables the sensor after 10 s without samples: the Band 10 stops by itself at ~25 s.
    while (Date.now() - from < ms) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const last = pushes.at(-1)?.at ?? from;
      const due = cycleMs ? Date.now() - (reEnables.at(-1) ?? from) >= cycleMs : Date.now() - last >= 10_000 && Date.now() - (reEnables.at(-1) ?? 0) >= 10_000;
      if (!due || Date.now() - from >= ms) continue;
      reEnables.push(Date.now());
      // After the ~25 s cut the Band 10 refuses every DvLite command (7f = 0x186A4); `cycleMs` tries to cycle before it.
      await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'DISABLE'), sliced: true });
      await new Promise((resolve) => setTimeout(resolve, 500));
      await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'ENABLE'), sliced: true });
    }
  } finally {
    await link
      .send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'DISABLE'), sliced: true })
      .catch((e: unknown) => log(`Acelerómetro: DISABLE sin enviar (${errorText(e)})`, { error: true }));
    off = true;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    stop();
    answers.stop();
  }
  const samples = pushes.reduce((n, p) => n + Math.floor(p.xyz.length / 3), 0);
  const span = pushes.length > 1 ? (pushes.at(-1)!.epoch - pushes[0].epoch) / 1000 : 0;
  const windows = Array.from({ length: Math.ceil(ms / 10_000) }, (_, i) => {
    const xyz = pushes.filter((p) => Math.floor((p.at - from) / 10_000) === i).flatMap((p) => p.xyz);
    if (xyz.length < 3) return `${i * 10}–${i * 10 + 10} s: sin muestras`;
    const mean = [0, 1, 2].map((axis) => (xyz.filter((_, j) => j % 3 === axis).reduce((a, b) => a + b, 0) / (xyz.length / 3)) * BAND9_ACC_SCALE);
    const dominant = 'xyz'[mean.reduce((best, v, j) => (Math.abs(v) > Math.abs(mean[best]) ? j : best), 0)];
    return `${i * 10}–${i * 10 + 10} s: x ${mean[0].toFixed(2)} y ${mean[1].toFixed(2)} z ${mean[2].toFixed(2)} m/s², |a| ${Math.hypot(...mean).toFixed(2)}, eje ${dominant}`;
  });
  log(`Acelerómetro: ${pushes.length} paquetes, ${samples} muestras; ${span ? `${(samples / span).toFixed(1)} Hz según el reloj de la pulsera` : 'sin frecuencia'}; ${afterOff} paquetes después del DISABLE`, {
    detail: [
      ...windows,
      `reactivaciones: ${reEnables.length ? reEnables.map((t) => `${Math.round((t - from) / 1000)} s`).join(', ') : 'ninguna'}`,
      `huecos de más de 1 s: ${
        pushes
          .slice(1)
          .map((p, i) => ({ at: Math.round((pushes[i].at - from) / 1000), gap: (p.epoch - pushes[i].epoch) / 1000 }))
          .filter((g) => g.gap > 1)
          .map((g) => `${g.gap.toFixed(1)} s a los ${g.at} s`)
          .join(', ') || 'ninguno'
      }`,
      `contador: ${pushes[0]?.counter ?? '—'} a ${pushes.at(-1)?.counter ?? '—'}`,
      `último paquete a los ${pushes.length ? Math.round((pushes.at(-1)!.at - from) / 1000) : '—'} s; largos: ${[...new Set(pushes.map((p) => p.length))].join(', ') || '—'} B`,
      ...raw.map((r) => `crudo ${r}`),
      `respuestas de 0x30: ${replies.length ? replies.slice(0, 14).join(' · ') : 'ninguna'}`,
    ],
    error: pushes.length === 0,
  });
  return { packets: pushes.length, firstEpoch: pushes[0]?.epoch, lastEpoch: pushes.at(-1)?.epoch };
}
