import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AuthRequest } from './auth.ts';
import { HuaweiCodecError } from './errors.ts';
import { getNested, getUint, parseTlv, serializeTlv, tlvValue, type Tlv } from './tlv.ts';
import {
  beaufort,
  currentWeatherRequest,
  emptyWeatherSettings,
  huaweiIcon,
  parseWeatherExtendedSupport,
  parseWeatherSunMoonSupport,
  parseWeatherSupport,
  sendWeather,
  weatherForecastRequest,
  weatherStartRequest,
  weatherSupportQuery,
  weatherUnitRequest,
  type WeatherReport,
  type WeatherSettings,
} from './weather.ts';

const hex = (tlv: Tlv) => Buffer.from(serializeTlv(tlv)).toString('hex');
const all: WeatherSettings = Object.fromEntries(Object.keys(emptyWeatherSettings()).map((k) => [k, true])) as unknown as WeatherSettings;

const report: WeatherReport = {
  observedAt: 0x01020304,
  location: 'Cba',
  current: { wmoCode: 3, isDay: true, temperature: 24.6, low: -2.4, high: 31, windSpeedKmh: 15, windDirection: 180, uvIndex: 7.4 },
  hourly: [{ time: 0x0a0b0c0d, wmoCode: 95, isDay: false, temperature: 18 }],
  daily: [{ wmoCode: 0, high: 30, low: 15 }],
};

test('start, unit and support queries', () => {
  assert.equal(hex(weatherStartRequest()), '010103');
  assert.equal(hex(weatherUnitRequest()), '010100');
  assert.equal(hex(weatherSupportQuery()), '0100');
});

test('support bitmaps', () => {
  assert.deepEqual(parseWeatherSupport([{ tag: 0x01, value: tlvValue.u8(0x7a) }]), {
    wind: true,
    temperature: true,
    locationName: true,
    currentTemperature: true,
    unit: true,
  });
  assert.equal(parseWeatherSupport([]), undefined);
  assert.deepEqual(parseWeatherExtendedSupport([{ tag: 0x01, value: tlvValue.u16(0x0005) }]), { time: true, source: false, icon: true });
  assert.deepEqual(parseWeatherSunMoonSupport([{ tag: 0x01, value: tlvValue.u32(0x02) }]), { sunRiseSet: false });
});

test('current weather follows CurrentWeatherRequest layout', () => {
  // 81{02 overcast, 03 S<<8 | Beaufort 3} 85{06 -2, 07 31} 08 "Cba" 09 25 0a °C 0c time 0e "GB" 0f UV 7
  assert.equal(
    hex(currentWeatherRequest(report, all, 'GB')),
    '8107020102030204038506' + '0601fe07011f' + '0803436261' + '090119' + '0a0100' + '0c0401020304' + '0e024742' + '0f0107',
  );
});

test('current weather leaves out absent values and unsupported fields', () => {
  const bare: WeatherReport = { ...report, location: undefined, current: { ...report.current, windSpeedKmh: undefined, uvIndex: undefined } };
  assert.equal(hex(currentWeatherRequest(bare, all, 'GB')), '8103020102' + '85060601fe07011f' + '090119' + '0a0100' + '0c0401020304' + '0e024742');
  assert.equal(hex(currentWeatherRequest(report, emptyWeatherSettings(), 'GB')), '');
});

test('forecast follows WeatherForecastData layout', () => {
  const settings = { ...emptyWeatherSettings(), icon: true, temperature: true };
  // 81{82{03 time, 04 thunderstorms, 05 18}} 90{91{12 observedAt, 13 sunny, 14 30, 15 15}}
  assert.equal(
    hex(weatherForecastRequest(report, settings)),
    '810e820c' + '03040a0b0c0d' + '040104' + '050112' + '9011910f' + '120401020304' + '130100' + '14011e' + '15010f',
  );
});

test('day rows: today at observedAt, then observedAt + 86400·n, at most 8 days and 24 hours', () => {
  const many: WeatherReport = {
    ...report,
    hourly: Array.from({ length: 30 }, (_, i) => ({ ...report.hourly[0]!, time: i })),
    daily: Array.from({ length: 10 }, () => report.daily[0]!),
  };
  const tlv = weatherForecastRequest(many, all);
  assert.equal(getNested(tlv, 0x81)!.length, 24);
  const days = getNested(tlv, 0x90)!.map(({ value }) => getUint(parseTlv(value), 0x12));
  assert.deepEqual(days, Array.from({ length: 8 }, (_, n) => 0x01020304 + 86_400 * n));
});

test('Córdoba December sun times: kept inside the row UTC day, dropped after 00:00 UTC', () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  const cordoba: WeatherReport = {
    ...report,
    observedAt: at('2026-12-21T15:00:00Z'), // 12:00 local (UTC−3)
    hourly: [],
    daily: [
      // 06:00 and 20:45 local = 09:00 and 23:45 UTC: same UTC day, both kept.
      { wmoCode: 0, high: 32, low: 18, sunrise: at('2026-12-21T09:00:00Z'), sunset: at('2026-12-21T23:45:00Z') },
      // 21:10 local = 00:10 UTC of the next day: sunset dropped, sunrise kept.
      { wmoCode: 0, high: 33, low: 19, sunrise: at('2026-12-22T09:01:00Z'), sunset: at('2026-12-23T00:10:00Z') },
    ],
  };
  const [today, tomorrow] = getNested(weatherForecastRequest(cordoba, all), 0x90)!.map(({ value }) => parseTlv(value));
  assert.equal(getUint(today!, 0x16), at('2026-12-21T09:00:00Z'));
  assert.equal(getUint(today!, 0x17), at('2026-12-21T23:45:00Z'));
  assert.equal(getUint(tomorrow!, 0x16), at('2026-12-22T09:01:00Z'));
  assert.equal(getUint(tomorrow!, 0x17), undefined);
  // Without sun support nothing is sent.
  const noSun = getNested(weatherForecastRequest(cordoba, { ...all, sunRiseSet: false }), 0x90)!.map(({ value }) => parseTlv(value));
  assert.equal(getUint(noSun[0]!, 0x16), undefined);
});

test('icons: WMO codes to Huawei bytes, unknown is 0x63', () => {
  assert.equal(huaweiIcon(0, true), 0x00);
  assert.equal(huaweiIcon(3, false), 0x02);
  assert.equal(huaweiIcon(45, true), 0x12);
  assert.equal(huaweiIcon(65, true), 0x09);
  assert.equal(huaweiIcon(99, true), 0x05);
  assert.equal(huaweiIcon(4, true), 0x63);
  assert.equal(huaweiIcon(-1, true), 0x63);
});

test('Beaufort from km/h, as WeatherSpec.toBeaufort', () => {
  assert.deepEqual([0, 2, 2.1, 15, 118, 118.1, 300].map(beaufort), [0, 0, 1, 3, 11, 12, 12]);
});

const status = (code: number): Tlv => [{ tag: 0x7f, value: tlvValue.u32(code) }];
const bitmap = (value: Uint8Array): Tlv => [{ tag: 0x01, value }];

function fakeLink(replies: Record<number, Tlv | 'timeout'>) {
  const sent: AuthRequest[] = [];
  return {
    sent,
    link: {
      exchange: async (request: AuthRequest) => {
        sent.push(request);
        const reply = replies[request.commandId];
        if (reply === 'timeout' || reply === undefined) throw new HuaweiCodecError('TIMEOUT', 'no reply');
        return reply;
      },
    },
  };
}

const replies = {
  0x09: status(100_003),
  0x05: status(100_000),
  0x02: bitmap(tlvValue.u8(0xff)),
  0x06: bitmap(tlvValue.u16(0x07)),
  0x0a: bitmap(tlvValue.u32(0x01)),
  0x01: status(100_000),
  0x08: status(100_000),
};
const uvBit = Uint8Array.of(0, 0, 0, 0, 0, 0x80); // bit 0x2F
const caps = (commands: number[], expandCapabilities?: Uint8Array) => ({ commands: new Map([[0x0f, commands]]), expandCapabilities });
const currentSent = (sent: AuthRequest[]) => sent.find((r) => r.commandId === 0x01)!.tlv;

test('sequence runs in GB order, encrypted and sliced, with UV when bit 0x2F is set', async () => {
  const { link, sent } = fakeLink(replies);
  const steps = await sendWeather(link, caps([0x01, 0x05, 0x06, 0x08, 0x0a], uvBit), report, 'fit-tracker');
  assert.deepEqual(
    steps.map((s) => [s.step, s.outcome]),
    ['start', 'unit', 'support', 'extended-support', 'sun-moon-support', 'current', 'forecast'].map((s) => [s, 'ok']),
  );
  assert.equal(steps[0]!.status, 100_003);
  assert.deepEqual(sent.map((r) => r.commandId), [0x09, 0x05, 0x02, 0x06, 0x0a, 0x01, 0x08]);
  assert.ok(sent.every((r) => r.serviceId === 0x0f && r.sliced && r.encrypt === undefined));
  assert.equal(getUint(currentSent(sent), 0x0f), 7);
  assert.equal(getUint(currentSent(sent), 0x0c), 0x01020304);
});

test('sequence stops when start is rejected', async () => {
  const { link, sent } = fakeLink({ ...replies, 0x09: status(100_001) });
  assert.deepEqual(await sendWeather(link, caps([0x01, 0x05, 0x06, 0x08, 0x0a], uvBit), report, 'x'), [
    { step: 'start', outcome: 'rejected', status: 100_001 },
  ]);
  assert.equal(sent.length, 1);
});

test('undeclared extended support is skipped, no UV without bit 0x2F, silence is no-reply', async () => {
  const { link, sent } = fakeLink({ ...replies, 0x08: 'timeout' });
  const steps = await sendWeather(link, caps([0x01, 0x08]), report, 'x');
  assert.deepEqual(
    steps.map((s) => [s.step, s.outcome]),
    [
      ['start', 'ok'],
      ['unit', 'skipped'],
      ['support', 'ok'],
      ['extended-support', 'skipped'],
      ['sun-moon-support', 'skipped'],
      ['current', 'ok'],
      ['forecast', 'no-reply'],
    ],
  );
  const current = currentSent(sent);
  assert.equal(getUint(current, 0x0f), undefined);
  assert.equal(getUint(current, 0x0c), undefined); // time needs extended support
  assert.equal(getUint(getNested(current, 0x81)!, 0x02), undefined); // icon needs extended support
});

test('nothing is sent when the band does not declare 0x0F/0x01', async () => {
  const { link, sent } = fakeLink(replies);
  assert.deepEqual(await sendWeather(link, caps([]), report, 'x'), [{ step: 'current', outcome: 'skipped' }]);
  assert.equal(sent.length, 0);
});
