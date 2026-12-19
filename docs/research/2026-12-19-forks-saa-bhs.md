# Community forks research: Huawei SAA fork and Band Health Sync

Base: `/Users/sjcuello/Documents/Repositories_Personal/fit-tracker/.research/`
Upstream: `gadgetbridge/` @ `b7bbf2c3b`. Band 10 support: `f42eb0181` (2025-03-24).
Path prefix used below: `J = app/src/main/java/nodomain/freeyourgadget/gadgetbridge`.

Method note: `git fetch` from the local partial upstream clone failed (`not our ref` / bad pack), so merge-bases were computed by intersecting `git rev-list` of each fork with upstream's 19,248 commits (SAA), and by tree/blob comparison against the documented baseline (BHS, squashed history). No remote was left behind.

---

## A. Gadgetbridge-huawei-saa (SyriusM, AGPLv3), branch `huawei-saa-accelerometer` @ `bbee6dbbc`

### 1. Merge-base and fork-only commits

FACT
- Merge-base: `18e8b9ce622fa5df5d6acc9c513396dd7689f0e3` (2026-10-16, "Weather: Share optimised solar calculations…"). It contains `f42eb0181`, so the Band 10 coordinator is present (`J/devices/huawei/huaweiband10/`).
- 19 fork-only commits (2026-10-16 to 2026-10-24). 18 are Huawei/SaA. `05ba9d945` (companion pairing hint) is generic.
  - `f3cf8ce3b` SaA support with raw accelerometer via DvLite
  - `4e5f65a23` stream HR via DvLite sensor 32
  - `84968c250` HR every ~5 min
  - `249de99de` feed ~25 Hz accel (keep every 4th sample)
  - `ade62126c` gentle hints, exact 1/4 decimation across packets
  - `747dca0aa`, `4b14fcbc3`, `339a4d0d8` hints/alarm vibration
  - `772d601c1` resume tracking after reconnect
  - `3a969689e` opt-in R-R intervals
  - `e9caa50ec` forward SpO2 (15-min minute-record autofetch)
  - `dc22e0a86` limit SaA to Band 8/9, tune for battery
  - `59a7de8ae`, `7f7f4998d`, `30507557b`, `c0cc55eeb`, `51f44014c`, `bbee6dbbc` (warnings, band alarm, HR retry, log filter, backup alarm, Polish strings)
- Other remote branches: `huawei-saa-v0.4-latest` contains the same 18 commits rebased on newer upstream (`fd2c88283`…`9b18cfec2`, 2026-11-02). Also `huawei-saa-clean`, `huawei-sleep-as-android`.
- Diff vs merge-base: 28 files, +1103/-8. Huawei files:
  - `J/devices/huawei/HuaweiCoordinator.java` (+44), `HuaweiFreebudsCoordinator.java` (+10), `huaweiband8/HuaweiBand8Coordinator.java` (+16), `huaweiband9/HuaweiBand9Coordinator.java` (+16)
  - `J/devices/huawei/packets/DvLiteSensor.java` (new, 95)
  - `J/service/devices/huawei/HuaweiSupportProvider.java` (+504), `AsynchronousResponse.java` (+79), `DvLiteLogFilter.java` (new, 86), `HuaweiBRSupport.java`/`HuaweiLESupport.java` (+10 each), `HuaweiSyncState.java`, `ResponseManager.java`
  - `J/service/devices/huawei/requests/SendDvLiteSensorControlRequest.java` (new), `DebugRequest.java`, `GetStepDataCountRequest.java`, `GetStepDataRequest.java`
  - generic: `J/devices/DeviceCoordinator.java`, `AbstractDeviceCoordinator.java`, `SleepAsAndroidFeature.java`, `J/service/SleepAsAndroidSender.java`, prefs XMLs/strings.

### 2. Raw accelerometer streaming (DvLite)

FACT (`J/devices/huawei/packets/DvLiteSensor.java`, commit messages `f3cf8ce3b`, `4e5f65a23`)
- Channel: Huawei "Wear Engine sensor virtualization (DvLite/DMSDP)", **service 0x30**. Upstream has no DvLite code (0x30 exists upstream only as an unrelated DeviceConfig command id).
- Control: **command 0x02** (`SensorControl`). TLV 0x01 = bytes `0x00 0x02` + ASCII RTSP-like text, NUL-terminated:
  `SET_PARAMETER * DMSDP/1.0\r\nServiceType: 2048\r\nDataSessionID: <sensorId>\r\nCSeq: <seq>\r\nDataVersion: 2\r\nRate: <rate>\r\nContent-Type: text/parameters\r\nContent-Length: <n>\r\n\r\nmsdp_trigger_method: ENABLE|DISABLE`
  `addToResponse = false` (fire-and-forget); CSeq incremented per send (`HuaweiSupportProvider.sendDvLiteSensorControl`).
- Sensor ids: **33 = accelerometer**, **32 = heart rate**. Rate: `1 = HIGH`, `2 = MID`. ACC enabled on MID; HR refused on MID (OperationResult -1), accepted on HIGH.
- Data: **command 0x01** (`SensorData`), TLV 0x01. Header 17 bytes = sensorId(1) + counter(8) + epoch ms (8, BE at offset 9). Then int16 LE x/y/z triplets; **10 samples per packet**.
- Scale: `ACC_RESOLUTION = 0.0023928226` m/s² per LSB ("reported by Band 9"). ~4180 LSB ≈ 1 g ⇒ about ±8 g on int16.
- HR payload: sensorId(1) + device uptime ms (8, BE) + bpm int32 LE at offset 9; >255 = error code.
- Rate: band streams **~100 Hz** on Band 9. Inconsistency: `c0cc55eeb` says "~100 packets/s", but 10 samples/packet at 100 Hz would be ~10 packets/s. Verify on device. Fork decimates 1/4 → ~25 Hz only because Sleep as Android sums magnitudes per 10 s window (`249de99de`: rest sums ~10500 vs ~2630). `ade62126c` fixed per-packet counter reset (kept 3/10 ≈ 32 Hz) by counting across packets (`AsynchronousResponse.handleDvLiteSensorData`, `ACC_DECIMATION = 4`).
- Lifecycle (`HuaweiSupportProvider`): ENABLE on SaA START_TRACKING, DISABLE on STOP_TRACKING; re-enable if no ACC samples for `DVLITE_ACC_STALE_MS = 10 s`; HR re-enabled `DVLITE_HR_STALE_MS = 120 s` after last reading (v0.4 "~2 min"), empty burst retried once after 45 s (`30507557b`); HR burst = ~14 s warm-up, ~7 readings at 1/s, LED off. Tracking resumed after reconnect (`772d601c1`). SET_BATCH_SIZE / SET_PAUSE / SET_SUSPENDED handled.
- Logging: `DvLiteLogFilter` (logback TurboFilter) drops per-packet debug lines; without it ~465 MB log/night.

Device gating (`dc22e0a86`)
- `HuaweiCoordinator.supportsDvLiteSleepTracking()` defaults to the experimental pref `huawei_experimental_sleep_as_android` (off). Band 8 and Band 9 coordinators override to `true`; FreeBuds override to `false`. Band 10 is **not** overridden ⇒ opt-in via device Experimental settings.
- Reason (commit message): "it is unknown whether movement and heart rate reach Sleep as Android on them, how much battery it costs, or how the device reacts." Not a known incompatibility, just untested.
- Battery measured on Band 9: ~0.6–0.7 %/h overnight (release v0.3 notes, `dc22e0a86`).

Evidence of Band 10 testing: **none**. No commit/diff mentions Band 10. Releases v0.3/v0.4 say "Still NOT tested: any device other than Band 9". Band 8 "enabled but not tested". GitHub issue #1 (2026-12-18, open): Band 11 user can't find Experimental settings or any SaA option, no reply.

INFERENCE
- DvLite/DMSDP is the Wear Engine sensor channel Huawei Health uses. Band 10 is the same LiteOS family as Band 8/9, so it plausibly exposes service 0x30. Whether it does is decided by the device's supported-services/commands negotiation; check the Band 10 service list in a GB debug log before relying on it.
- Issue #1 suggests the experimental-settings path may not surface on newer bands (Band 11), so Band 10 may need a code override, not just a toggle.
- For our app: DvLite gives raw 3-axis accel at ~100 Hz with device epoch timestamps. That is suitable for our own activity/sleep features, but the battery cost of continuous ACC was only measured at ~0.6–0.7 %/h together with HR bursts.

### 3. R-R intervals opt-in (`3a969689e`)

FACT
- Source: the band's stress measurement, upstream packet class `J/devices/huawei/packets/HrRriTest.java` (service **0x19**; upstream since `55df3c7aa`, "Basic stress support").
  - Open/close: command **0x01**, TLV 0x01 = type byte, encrypted. Fork uses `RRI_OPEN = 3`, `RRI_CLOSE = 4` via upstream `SendHROpenCloseRequest`.
  - Data: command **0x05**, TLV 0x82 → list of 0x83 containers, each with `0x04` = RRI (short, ms) and `0x05` = SQI (byte).
- Quality: intervals with `sqi == 0` are dropped (`AsynchronousResponse.handleRriData`). No other SQI threshold.
- Behaviour: stream opens on START, about 4 intervals every 4 s, closes on STOP. Stale timeout `RRI_STALE_MS = 30 s`. It **keeps the measurement screen on for the whole session**, so it is behind a separate pref (off by default) and a new feature flag `SleepAsAndroidFeature.RR_INTERVALS_SCREEN_ON`. Timestamps are phone `System.currentTimeMillis()` at receipt, not device time.
- Gating: declared in `HuaweiCoordinator.getSleepAsAndroidFeatures()` only when `supportsDvLiteSleepTracking` (Band 8/9 or opt-in). Tested on Band 9 only.

INFERENCE: screen-on makes this unsuitable for continuous overnight HRV on Band 10. A short spot-check HRV window (1–5 min) is viable if Band 10 supports stress (0x19).

### 4. Releases / tested devices

FACT (`gh release list`): v0.1–v0.4 pre-releases (2026-10-16 to 2026-10-24), debug-signed. Band 9 tested over several nights (Samsung Note10+). Band 8 enabled but untested. Other Huawei/Honor off by default. FreeBuds and BR devices untested/unsupported. README is unchanged upstream README.

---

## B. band-health-sync (xiaoyou5602, AGPLv3), `master` @ `e7e6883`

History: 35 commits, squashed initial import `368555f` (2026-09-02). Baseline per `docs/PATCHES.md`: upstream **`a5013a932`** (2026-07-22, "Initial support for AK86"), which contains Band 10 (`f42eb0181`). Java tree vs baseline: 34 added, 79 modified, 1 deleted. Huawei files touched:
`J/devices/huawei/{HuaweiCoordinator,HuaweiPacket,HuaweiSampleProvider,HuaweiSettingsCustomizer}.java`, `huaweiband10/HuaweiBand10Coordinator.java`, `packets/HrRriTest.java`, `packets/PhoneAlarm.java` (new);
`J/service/devices/huawei/{AsynchronousResponse,HuaweiBRSupport,HuaweiLESupport,HuaweiSupportProvider,HuaweiSyncState,HuaweiWeatherManager,ResponseManager}.java`, new `HuaweiHeartRate{Measurement,Session,SyncScheduler,DebugProbeContract}.java`, `HuaweiPhoneAlarmDebugProbeContract.java`;
`requests/{GetStepDataCountRequest,GetStepDataRequest,Request,SendNotificationRequest,SendSleepBreathRequest,SendWeatherForecastRequest,SetTruSleepRequest}.java`, new `PhoneAlarmRequest.java`.

### 5. docs/PATCHES.md (translated summary)

FACT. Each patch, with the code areas the doc names:
- **Identity/build**: separate package `nodomain.freeyourgadget.gadgetbridge.toge` (can coexist with GB), JDK 17, SDK 37, fixed release signing, no obfuscation.
- **Connection/devices** (`service/DeviceCommunicationService`, `GBCompanionDeviceService`, `service/devices/huawei/`, `CompanionPairingFragment`, `GBDeviceAdapterv2`):
  - Huawei reconnect recovery: on disconnect, invalidate pending requests/handlers; rebuild protocol and sync queue on re-init. If a sync makes no protocol progress for 5 min, close the connection and auto-reconnect (`SYNC_IDLE_TIMEOUT_MS`).
  - Companion-device binding + presence listening (Android 16 compatible).
  - Restore connection after the system recreates the service (`START_STICKY` null intent, 5 s fallback).
  - **Protect sleep-monitoring settings**: on connect, skip TruSleep / sleep-breath "off" commands the user never set. Explicit toggles still apply.
  - Xiaomi/Huami background health sync every 3 min (configurable 1/3/5/10).
  - **Huawei background HR fast sync**: default every 3 min (off/1/3/5/10). Mutually exclusive with full sync. Notifies downstream only if the newest HR timestamp advanced.
- **Weather/alarm/display** (`util/builtinweather/`, `externalevents/PhoneAlarm*`, Widget, `SleepAnalysis`, dashboard):
  - **Band 10 one-shot HR** from the home card: stop sent at first valid reading; not stored or uploaded.
  - Built-in Open-Meteo weather.
  - Phone alarm mirroring: Band 10 uses native start/stop commands; dismiss/snooze from band triggers HyperOS notification actions.
  - Sleep attributed to wake-up date, awake phases excluded. Widget fixes. Dashboard crash fix.
- **Export/backup** (`util/PeriodicExporter`, `util/backup/`, `InstallerBackupReceiver`): DB auto-export every 15 min, 5 s debounce on `ACTION_NEW_DATA`; merge-back of missing history; DUMP-protected pre-install ZIP backup.
- **Health sync** (`util/healthconnect/`, `util/selfhostedhealth/`, `util/cycle/`, `NewDataReceiver`):
  - Health Connect writes then wakes HCWebhook.
  - Self-hosted direct upload (details in §8).
  - Optional workout summaries (off by default).
  - Optional menstrual cycle context via `/cycle`.
  - Token never logged.

### 6. TruSleep claim

FACT
- Upstream path: `J/service/devices/huawei/HuaweiSupportProvider.java` init queue (upstream HEAD lines ~1091–1092) unconditionally adds `new SetTruSleepRequest(this)` and `new SendSleepBreathRequest(this)`.
- `SetTruSleepRequest.createRequest()` reads pref `trusleep` (`HuaweiConstants.PREF_HUAWEI_TRUSLEEP`) **default false** and sends `FitnessData.TruSleep.Request`: service **0x07**, command **0x16**, TLV 0x01 = bool. So unless the user toggled TruSleep on in GB, every connect sends TruSleep=**off**.
- Same for `SendSleepBreathRequest`: service **0x2d** cmd **0x01**, TLV type 0 (off) / 2 (on), pref default false.
- Fork change: in `J/service/devices/huawei/requests/SetTruSleepRequest.java` and `SendSleepBreathRequest.java`, add a `userRequested` flag. `requestSupported()` returns false on the connect path when the pref is off. The settings-change handler (`HuaweiSupportProvider` ~L2181/2202) passes `true`.
- Still present in upstream HEAD `b7bbf2c3b`. The last change to `SetTruSleepRequest` was `73035e702`; it was introduced in `6f83fc815`.
- Applies to Band 10: yes, wherever `deviceState.supportsTruSleep()` is true. `docs/GUIDE.md` says the verified device is Band 10, and step 2 tells users to enable TruSleep in device settings.

INFERENCE: this is a real footgun for us. Our own client must never write TruSleep (0x07/0x16) or sleep-breath (0x2d/0x01) on connect, only on explicit user action. Without TruSleep the band records only basic sleep, so there are no rich stages.

### 7. HR fast sync

FACT (`HuaweiSupportProvider.restartBackgroundHeartRateSync` / `startBackgroundHeartRateSync`, `HuaweiHeartRateSyncScheduler.java`)
- Command: no dedicated HR history command. It runs `GetStepDataCountRequest` → `GetStepDataRequest` = **FitnessData service 0x07, MessageCount.stepId 0x0A / MessageData.stepId 0x0B** (minute activity records that carry HR), window `[lastStepFetchTimestamp - 300 s, now]` (or last 24 h).
- Cadence: pref `PREF_HUAWEI_HEART_RATE_SYNC_INTERVAL`, default **3 min**, allowed 0/1/3/5/10. Scheduler is non-overlapping: the next round is scheduled only after completion (`inFlight` guard), skipped if a full sync is running (`syncState.startHeartRateSync()`), with a 30 s request timeout.
- After completion, it signals `GB.signalActivityDataFinish` only if the newest HR timestamp advanced (avoids upload churn).
- Battery: no measurements given. Design notes in PATCHES only: "Android doze may delay; no exact alarms or permanent wakelock added." Only runs while connected and initialized.

Bonus FACT, Band 10 one-shot HR (`HuaweiHeartRateMeasurement.java`, `HuaweiHeartRateSession.java`, `HrRriTest.RealtimeData`): `HrRriTest` open (type 1) / close (type 2) on service **0x19 cmd 0x01**, realtime samples on **0x19 cmd 0x03** (TLV 0x81/0x01 → 0x82/0x02 entries: 0x03 = bpm byte, 0x04 = 4-byte BE seconds, 0x05 = credibility byte), 20 s timeout. Only enabled for `HuaweiBand10Coordinator` (`supportsManualHeartRateMeasurement`).

INFERENCE: polling minute records every 3 min gives near-live HR at minute resolution without the realtime stream. This is the cheapest "fresh HR" strategy for our sync worker. 0x19/0x03 realtime on Band 10 is proven by this fork.

### 8. Upload contract

FACT (client: `J/util/selfhostedhealth/*.kt`, `J/externalevents/NewDataReceiver.java`; server: separate repo `github.com/xiaoyou5602/health-mcp`, MIT, `health-server.js` ~690 lines, Express + MCP SDK, Node 20+)
- Endpoints: `POST /api/health` (auto-appended to a bare origin, `SelfHostedHealthEndpoint.normalize`), `POST /cycle`, `GET /api/health?days=1..62` (read token), MCP at `/mcp` (Streamable HTTP, tool `health_read`), `GET /health|/healthz`.
- Auth: `Authorization: Bearer <ingest token>` (whitespace stripped). Separate read token for MCP/GET. Server checks with a plain string compare (`!==`). Min 16 chars per GUIDE.
- Payload (one POST **per local day**, `SelfHostedHealthPayload.build`):
  `{ date: "YYYY-MM-DD", steps?: {total}, heart_rate?: [{timestamp: ISO-8601 with offset, value}], sleep?: [{session_start_time, session_end_time, duration_seconds (asleep only), stages: [{stage: deep|light|rem|awake, start_time, end_time, duration_seconds}]}], workouts?: [...] }`.
  HR averaged into 5-min buckets (server keeps the last 288/day). Steps summed per local day. Sleep keyed by wake-up date, uploaded only if end ≤ min(now, newest sample) − 10 min. Days with only `date` are skipped.
- Workouts (`SelfHostedWorkoutPayload.kt`, opt-in): allowlist `id, raw_type, activity_kind, start_time, end_time, timezone, captured_at, active_seconds, total_seconds, distance_meters, active_calories, average/min/max_heart_rate`. id = `gbw1:<WORKOUT_ID>:<startSec>:<rawType>:<ActivityKind>`. Max 128/day. Strict range validation.
- Cycle: `{enabled:false}` or `{enabled:true, last_start, cycle_length_days, cycle_period_days, last_confirmed?}`.
- Batching/triggers: WorkManager one-time work per device on `ACTION_NEW_DATA`, `ExistingWorkPolicy.REPLACE`, **10 s debounce**. Optional periodic safety net (default 30 min, network-connected constraint). Window = cursor − 24 h look-back, capped at 31 days. Days are uploaded sequentially; stop at first failure.
- Retry: 5xx/429/IO = retryable (`Result.retry()`, up to 5 attempts, WorkManager default backoff). 4xx/malformed = non-retryable. Per-device cursors (`selfhosted_health_cursor_<ADDR>`, `…_sleep_cursor_<ADDR>`) advance only on a fully clean run.
- Idempotency is **server-side merge**: steps = max, HR dedup by exact timestamp string (keep last 288), sleep dedup by overlapping span keeping the more complete session, workouts merged by id. Storage is JSON files per date (`writeFileSync` via temp file). No idempotency key header.
- Synthetic contract fixtures: commit `c621029` (PR #1 by isStella-zzzx, follow-up `8a8848f`). It adds `tests/WORKOUT_SUMMARY_V1.md` (spec of the workout wire contract, states all fixtures are synthetic with no device provenance), `tests/workout-wire-jvm.ps1` (standalone JVM check emitting `cycling-wire.json`), and `app/src/test/.../util/selfhostedhealth/SelfHostedWorkoutPayloadTest.java`. Other contract tests: `SelfHostedHealthPayloadTest.java`, `SelfHostedHealthEndpointTest.java`, `SelfHostedWorkoutSyncTest.java`, `SelfHostedWorkoutReaderTest.java`, `SelfHostedHealthLogTest.java`. Server tests: `health-mcp/health-server.test.js`.

INFERENCE for our NestJS/Postgres design: the merge semantics (max steps, HR by timestamp, sleep by overlap/most-complete, workouts by stable id) are a good proven baseline. Our version should add explicit idempotency keys, `device_id` scoping, and DB uniqueness constraints instead of per-day JSON files. Averaging to 5-min buckets is lossy; we should keep raw minute HR.

### 9. Tested devices

FACT: `docs/GUIDE.md` L17: "验证设备：Huawei Band 10" (verified device: Huawei Band 10). L64: Band 10 is natively supported upstream. Band 10-specific code: one-shot HR, native phone-alarm start/stop (`packets/PhoneAlarm.java`, `requests/PhoneAlarmRequest.java`). No other Huawei model is claimed as tested.

---

## Licensing note
Both forks are AGPLv3 (Gadgetbridge). Copying code into our app makes it a derivative, and AGPL obligations apply if distributed or network-served. `health-mcp` server is MIT. Reuse protocol knowledge (IDs, formats) rather than code unless AGPL is acceptable.
