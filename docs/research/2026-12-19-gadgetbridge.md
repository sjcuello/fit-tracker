# Gadgetbridge Huawei protocol: research for Huawei Band 10 TS port

Repo: `.research/gadgetbridge` (Codeberg upstream, AGPLv3), HEAD b7bbf2c3b (2026-12-19).
Path prefixes used below:
- `D/` = `app/src/main/java/nodomain/freeyourgadget/gadgetbridge/devices/huawei/`
- `S/` = `app/src/main/java/nodomain/freeyourgadget/gadgetbridge/service/devices/huawei/`
- `T/` = `app/src/test/java/nodomain/freeyourgadget/gadgetbridge/`

Note: the clone is partial (`--filter=blob:none`). Codeberg rate-limited blob fetches (HTTP 429), so `git log -G` (pickaxe) could not run. Commit history was searched by message (`--grep`). File contents come from the checked-out working tree.

## 1. Band 10 support

**FACT**
- Commit f42eb0181 (2025-03-24, rare-magma) changed 4 files, +50 lines:
  - `D/HuaweiConstants.java:88`: `HU_BAND10_NAME = "huawei band 10-"`.
  - New `D/huaweiband10/HuaweiBand10Coordinator.java`: `extends HuaweiLECoordinator`. Its name pattern is `HU_BAND10_NAME + ".*"`, case-insensitive. `DeviceKind.FITNESS_BAND`. It overrides nothing else, so it adds **no capability flags**.
  - `model/DeviceType.java:1329`: `HUAWEIBAND10(HuaweiBand10Coordinator::new)`.
  - `res/values/strings.xml`: `devicetype_huawei_band10`.
- `T/devices/BluetoothNameTest.java:369` uses the real name `"HUAWEI Band 10-CF0"` (issue #7483).
- Base class `D/HuaweiLECoordinator.java` sets `getHuaweiType()` = `BLE` and `isTransactionCrypted()` = true. In `HuaweiCoordinator`, `isNewHonorProtocol()` = false and `supportsHiChainPake()` = false.
- Every capability is **discovered at runtime**, not hard-coded per device. `D/HuaweiState.java` checks capabilities with `supportsCommandForService(svc, cmd)`, filled from the SupportedServices and SupportedCommands responses, and with `supportsExpandCapability(n)`.
- Later Band-10-specific commit: c3e07cecc (2026-11-29), "Huawei: treat a missing battery level tag as 'not reported'". Band 10 leaves TLV tag 0x01 out of its BatteryLevel (0x01/0x08) response. Before this fix, that missing tag threw `MissingTagException` and stopped the battery poll. Test: `T/devices/huawei/packets/TestDeviceConfig.java:520` (`testBatteryLevelResponseNotReported`).
- CHANGELOG.md has two Band 10 entries: line 1281 "Initial support for Huawei Band 10" (0.85.0) and line 82 "Huawei Band 10: Fix battery level". Lines 684 and 1103 are Xiaomi bands.

## 2. Transport (BLE GATT)

**FACT** (`D/HuaweiConstants.java:25-27`)
- Service `0000FE86-0000-1000-8000-00805f9b34fb`.
- Write characteristic `0000FE01-...`; read/notify characteristic `0000FE02-...`. **The FE01/FE02 characteristic UUIDs are confirmed. Their service is FE86.**
- The Honor variants (`c5f0ad48…`, write `2a5fc8bd…`, read `a563d757…`) apply only when `isNewHonorProtocol()` is true. That is not the case for Band 10.

Connection behaviour:
- `S/HuaweiSupportProvider.java:497-513`, `initializeDevice`: enables notifications on FE02, sets the state to AUTHENTICATING, then sends LinkParams.
- `S/HuaweiLESupport.java` returns `useAutoConnect()` = true.
- Writes go through `S/requests/Request.java:347-352`, `builderLe.write(FE01, data)`, using the default GATT write type.

MTU and slicing:
- **No `requestMtu` call** exists anywhere in the Huawei code.
- The band reports two values in the LinkParams response (`D/packets/DeviceConfig.java:70-114`, `S/requests/GetLinkParamsRequest.java:76-87`): `sliceSize` (tag 0x02, default 0xF4) and `mtu` (tag 0x03).
- Two layers split outgoing data:
  - Protocol slicing at `sliceSize`, in `D/HuaweiPacket.java:877`.
  - Raw chunking of each serialized frame into pieces of at most `mtu` bytes, in `Request.java:208-219`.
- **INFERENCE:** on iOS/RN the GATT MTU is negotiated by the OS. Chunks must be no larger than min(band mtu, ATT MTU - 3).

## 3. Packet layer

**FACT.** Classes: `D/HuaweiPacket.java` (1162 lines), `D/HuaweiTLV.java` (495), `D/HuaweiCrypto.java` (278), `util/CryptoUtils.java`, and `util/CheckSums.java` (`getCRC16`).

Unsliced frame (`serializeUnsliced`, line 938):
`5A | len:u16 BE (= 1 + 2 + tlvLen) | 00 | serviceId | commandId | TLV... | CRC16 BE`

Sliced frame (`serializeSliced`, line 877):
`5A | len:u16 | slice | flag | [svc|cmd only in first slice] | chunk | CRC16`
- `slice` is 01 for the first slice, 02 for middle slices, 03 for the last.
- `flag` is a counter starting at 0.
- The CRC covers every byte from 5A through the end of the chunk.

Checksum: `CheckSums.getCRC16(data, 0x0000)` is the CCITT polynomial 0x1021 with init 0, i.e. **CRC-16/XMODEM**.

Parse (`parseData`, ~line 340):
- Partial buffers are accumulated and slices are reassembled.
- Exceptions: 0x0A/0x05, 0x28/0x06, 0x2C/0x05 and 0x1C/0x05 carry a raw (non-TLV) payload. These are file/upload block data.

TLV (`HuaweiTLV`): `tag:u8 | len:VarInt | value`. The VarInt is 7 bits per byte, big-endian, with 0x80 as the continuation bit (`VarInt` class at line 426). Tag 127 (0x7F) is the result/error code; 0x000186A0 means success.

Encryption (`HuaweiTLV.encryptRaw` at line 391, `decryptRaw` at line 410):
- The whole TLV is replaced by `{0x7C: 01, 0x7D: iv(16), 0x7E: ciphertext}`.
- Cipher choice: **AES-GCM NoPadding** when `encryptMethod == 1` (LinkParams tag 0x0C) or `deviceSupportType == 4`. Otherwise **AES-CBC PKCS5**.
- Key: `paramsProvider.getSecretKey()`, the per-device persisted "authkey" (16 bytes; in HiChain mode the key is derived via HKDF).
- IV (`HuaweiCrypto.initializationVector`, line 199): 12 random bytes followed by a 4-byte BE counter. The counter is incremented per packet and wraps to 1. Its initial value comes from the BondParams response (`GetBondParamsRequest` → `setEncryptionCounter`).
- Incoming packets are decrypted when tag 0x7C is true (`HuaweiPacket.attemptDecrypt`, line 282).

## 4. Authentication and pairing

**FACT.** The state machine is in `S/HuaweiSupportProvider.java:497-860`.

1. **LinkParams** (0x01/0x01) returns protocolVersion, sliceSize, mtu, serverNonce (tag 0x05; byte[1] is authVersion), deviceSupportType (tag 0x07), authAlgo (0x08), bondState (0x09), encryptMethod (0x0C).
2. Because the device type is BLE, the DeviceStatus check is skipped and the flow goes straight to `initializeDeviceDealHiChain`.
3. Branch on `deviceSupportType` (`isHiChain()`, line 583):
   - 1, 3 or 4 → HiChain.
   - 2 → HiChainLite.
   - anything else → "normal" mode.
   - When HiChain applies: **SecurityNegotiation** (0x01/0x33, sending a fake androidId and `Build.MODEL`) returns authType, then:
     - authType == 0x186A0 or HiChain3 → `GetHiChainRequest` (0x01/0x28). It is a 4-step HMAC/HKDF/AES-GCM exchange. On first connection it is preceded by **PinCode** (0x01/0x2C); the band supplies the pin, which is decrypted with the static digest secret. The flow is operation 1 = auth, then operation 2 = bind. Final session key = `HKDF(sessionKey, randSelf||randPeer, "hichain_return_key")`.
     - authType 1 or 2 → HiChainLite: **Auth** (0x01/0x13, HMAC-SHA256 challenge/response, PBKDF2 variant) → **BondParams** (0x01/0x0F) → **Bond** (0x01/0x0E, which sends the authkey encrypted with the "firstKey" derived during Auth).
   - Normal mode: Auth → BondParams → Bond. The Bond key is wrapped with `HuaweiCrypto.createSecretKey(mac)`, which uses static key material plus the band MAC.
4. `initializeDeviceConfigure` (line 779) sends **ProductInfo** (0x01/0x07), **SetTime** (0x01/0x05), **BatteryLevel** (0x01/0x08), and **SupportedServices** (0x01/0x02). SupportedServices is followed by SupportedCommands (0x01/0x03), with the phone sending its known-command list (`DeviceConfig.java:182`). That in turn kicks off `initializeDynamicServices` (line 996).

Secrets persisted in per-device SharedPreferences (FACT, lines 803-870):
- `authkey`: 16 random bytes generated by the phone (`createSecretKey`). In HiChain mode it is overwritten with the auth token from step 3.
- `huawei_address`: a fake phone MAC `FF:FF:FF:xx:xx:xx`. Its last 6 hex characters are used as the "serial".
- A fake androidId: 16 random bytes as hex, used as the HiChain authIdSelf.
- **No Huawei account is needed for auth.** `huawei_account` is used only by `SendExtendedAccountRequest`, which is gated by `supportsAccountJudgment && supportsAccountSwitch`.

Reconnect: `firstConnection` is false.
- HiChain: skips PinCode, runs operationCode 2 (bind) with psk = HMAC(authkey, seed).
- HiChainLite: skips PinCode if `authVersion == 2` or a pin is already present.
- Normal mode: repeats Auth/Bond with the same stored authkey.

**INFERENCE:**
- Band 10's actual mode is not hard-coded; it depends on the band's LinkParams tag 0x07. Recent Huawei bands (Band 7 and later) are commonly reported to use HiChain (supportType 1/3/4), so a first pair would show a PIN on the band. Verify with a real capture.
- Docs: no pairing-doc links exist in the Huawei code. The only URLs are FreeBuds/MBB references and PR #4325.

## 5. Commands and services catalog

All in `D/packets/*.java` (32 files, 10,487 lines). The generic incoming dispatcher is `HuaweiPacket.parse`, a switch on svc/cmd at about line 440.

| Area | svc/cmd | Packet class | Request / handler | Gate |
|---|---|---|---|---|
| Link/auth/bond | 0x01/0x01, 0x13, 0x0F, 0x0E, 0x28, 0x2C, 0x33 | `DeviceConfig.{LinkParams,Auth,BondParams,Bond,HiChain,PinCode,SecurityNegotiation}` | `Get*Request` | – |
| Services/commands | 0x01/0x02, 0x03; ExpandCapability 0x37 | `DeviceConfig.SupportedServices/SupportedCommands/ExpandCapability` | `GetSupported*`, `GetExpandCapabilityRequest` | – |
| Device info / firmware | 0x01/0x07 | `DeviceConfig.ProductInfo` | `GetProductInformationRequest` | always |
| Battery | 0x01/0x08 (+ async push) | `DeviceConfig.BatteryLevel` | `GetBatteryLevelRequest`, `AsynchronousResponse.handleAsyncBattery` | always; also P2P `HuaweiP2PBatteryService` |
| Step/activity history (incl. per-minute HR, SpO2, resting HR) | 0x07/0x0A count, 0x0B data | `FitnessData.MessageCount/MessageData.StepResponse` (bitmap TVs at lines 384-500: `heartrate`, `spo`, `restingHeartRate`) | `GetStepDataCountRequest`, `GetStepDataRequest` | always attempted |
| Basic sleep history | 0x07/0x0C count, 0x0D data | `FitnessData.MessageData.SleepResponse` | `GetSleepDataCountRequest`, `GetSleepDataRequest` | always attempted |
| Daily totals | 0x07/0x03 | `FitnessData.FitnessTotals` | `GetFitnessTotalsRequest` | – |
| TruSleep detailed sleep (files) | 0x0A file download (old) or 0x2C (new, `truSleepNewSync` from SettingRelated 0x01/0x31); files `sleep_state.bin` / `sleep_data.bin` | `FileDownloadService0A/2C`, parser `D/HuaweiTruSleepParser.java` | `downloadTruSleepData` (`S/HuaweiSupportProvider.java:2941`) | `supportsTruSleep()` = cmd 0x07/0x16 |
| Sleep details via dictionary | 0x2C file `sequence_data`, dict class 700013 (`HuaweiDictTypes.SLEEP_DETAILS_CLASS`) | `D/HuaweiSequenceDataFileParser.java`, `D/HuaweiTrueSleepSequenceDataParser.java` | `downloadDictTrueSleepData` (line 2832), tried first | `supportsDictSleepSync()` = expandCap 143 |
| Real-time HR | setting only: 0x07/0x1C `EnableRealtimeHeartRate`, 0x07/0x17 `EnableAutomaticHeartrate` | `FitnessData` | `SetAutomaticHeartrateRequest` | `supportsRealtimeHeartRate` = 0x07/0x1C |
| RRI (0x19) | 0x19/0x01 OpenOrClose, 0x19/0x05 RriData (async) | `D/packets/HrRriTest.java` | `SendHROpenCloseRequest`; used only by `S/HuaweiStressCalibration.java` | – |
| RRI history file | `rrisqi_data.bin` (`FileType.RRI`) | – | `HuaweiFileDownloadManager:188` | – |
| SpO2 | auto setting 0x07/0x24, alert 0x07/0x25; values come in step data (`spo`); workout SpO2 0x17/0x14 | `FitnessData`, `Workout` | `SetAutomaticSpoRequest` | `supportsSPo2` = 0x07/0x24 |
| Stress | setting 0x20/0x09; history = 0x0A/0x2C files, parsed by `D/HuaweiStressParser.java` | `D/packets/Stress.java` | `downloadStressData` (line 2993) | `supportsAutoStress` = 0x20/0x09 |
| HRV | P2P dictionary sync, class 500044 | `S/p2p/dictionarysync/HuaweiDictionarySyncHRV.java`, `S/p2p/HuaweiP2PDataDictionarySyncService.java` (P2P svc 0x34/0x01) | `fetchActivityDataP2P` (line 1790) | `supportsHRV` = expandCap 235; P2P = 0x34/0x01 |
| Workouts | 0x17/0x07 count, 0x08 totals, 0x0A data, 0x0C pace, 0x0E swim, 0x14 SpO2, 0x16 sections; GPS/PDR files | `D/packets/Workout.java` (1181 lines), `S/HuaweiWorkoutGbParser.java`, `S/HuaweiWorkoutSyncManager.java` | `fetchWorkoutData` (line 1829) | `supportsWorkouts` = 0x17/0x01 |
| File download engine | 0x0A/0x01-0x05, 0x2C/0x01-0x05 | `FileDownloadService0A.java`, `FileDownloadService2C.java` | `S/HuaweiFileDownloadManager.java` (987 lines) | – |
| DataSync (0x37) | 0x37/0x01-0x04 | `D/packets/DataSync.java` | `S/datasync/*` (sleep apnea, ECG, emotion…) | per capability |

**FACT:** there is no live HR streaming. `HuaweiLESupport` does not override `onEnableRealtimeHeartRateMeasurement`.

**INFERENCE:** live HR would require the 0x19 RRI open/close (as in stress calibration) or the band's continuous mode plus re-sync.

## 6. Settings writes during initialization (TruSleep claim)

**FACT: the claim is confirmed for TruSleep.**
- `S/HuaweiSupportProvider.java:1091` queues `new SetTruSleepRequest(this)` in `initializeDynamicServices` on **every connection**.
- `S/requests/SetTruSleepRequest.java` sends 0x07/0x16, TLV `{0x01: pref "trusleep"}`. The pref **defaults to false**; the XML default in `res/xml/devicesettings_trusleep.xml` is also false.
- The only condition is `supportsTruSleep()` (the band lists cmd 0x07/0x16).
- So unless the user has turned on the Gadgetbridge TruSleep switch, every connect writes TruSleep=OFF to the band.
- The settings UI shows a warning (`huawei_trusleep_warning`).
- **INFERENCE:** the band then stops recording TruSleep-grade sleep data.

Writes in `initializeDeviceConfigure` (always): **SetTimeRequest** (0x01/0x05) at line 834. The first connection also forces the local pref `PREF_ACTIVATE_DISPLAY_ON_LIFT="p_on"`, which is later written via SetActivateOnLift.

Writes in `initializeDynamicServices` (lines 1048-1095). Each skips itself unless `requestSupported()` holds; values come from prefs or defaults.

| Request | svc/cmd | Gate | Value sent (default) |
|---|---|---|---|
| SendExtendedAccountRequest | AccountRelated | accountJudgment && accountSwitch | huawei_account ("") |
| AcceptAgreementsRequest | 0x01/0x30 | supportsAcceptAgreement | accept |
| SendReverseCapabilitiesRequest | 0x01/0x3F | supportsReverseCapabilities | phone capabilities |
| SendSetUpDeviceStatusRequest | DeviceConfig | supportsMultiDevice | – |
| SendDndDeleteRequest + SendDndAddRequest | DeviceConfig | supportsDoNotDisturb | **DND "off"**, lift-wrist false |
| SendMenstrualCapabilityRequest | Menstrual | supportsMenstrual | – |
| SendNotifyHeartRateCapabilityRequest | 0x17/0x17 | workoutsTrustHeartRate | – |
| SendNotifyRestHeartRateCapabilityRequest | 0x07/0x23 | fitnessRestHeartRate | – |
| **SendFitnessUserInfoRequest** | 0x07/0x02 | **no gate (always)** | height/weight/age/gender from ActivityUser |
| SendRunPaceConfigRequest | 0x07/0x28 | supportsRunPaceConfig | – |
| SendDeviceReportThreshold | 0x07/0x0E | supportsDeviceReportThreshold | – |
| SendHeartRateZonesConfig | 0x07/0x13 or 0x21 | heartRateZones && !track | HR zones |
| SetMediumToStrengthThresholdRequest | 0x07/0x29 | fitnessThresholdValue | – |
| SendFitnessGoalRequest | 0x07/0x01 | supportsMotionGoal | steps goal (GB default) |
| SendCameraRemoteSetupEvent | CameraRemote | cameraRemote && pref (false) | – |
| SetActivateOnLiftRequest | 0x01/… | supportsActivateOnLift | pref lift-wrist (false; forced "p_on" on first connect) |
| SetWearLocationRequest | DeviceConfig | supportsWearLocation | "left" |
| SetNavigateOnRotateRequest | DeviceConfig | rotateToCycleInfo | false |
| SetNotificationRequest | Notifications | supportsNotification | PREF_NOTIFICATION_ENABLE (false) |
| SetWearMessagePushRequest | Notifications | DND && wearMessagePush | false |
| SetTimeZoneIdRequest | DeviceConfig | timeAndZoneId | phone TZ |
| SetLanguageSettingRequest | LocaleConfig | languageSetting | "auto" |
| SetDateFormatRequest | 0x01/0x04 | dateFormat | "auto", "MM/dd/yyyy" |
| SetActivityReminderRequest | 0x07/0x07 | activityReminder | **off** (60 min, 06:00-23:00) |
| **SetTruSleepRequest** | 0x07/0x16 | supportsTruSleep | **false** |
| SendSleepBreathRequest | Breath | supportsSleepBreath | **false** |
| **SendOTASetAutoUpdate** | OTA | supportsOTAAutoUpdate | **false (hard-coded)** |
| SendCountryCodeRequest | AccountRelated | sendCountryCode && enabled | country |
| SendSetECGOpenRequest | ECG | supportsECGOpen | – |

Other init activity (reads or registrations):
- GetDualChannel, GetSettingRelated, GetActivityType, GetWearStatus, GetConnectStatus, GetDndLiftWristType, GetNotificationCapabilities and Constraints, GetWatchfaceParams, GetAppInfoParams, SendGetDefaultSwitch, GetMusicInfoParams, GetExtendedMusicInfoParams, GetContactsCount, GetOTAChangeLog, GetWorkoutCapability, GetEventAlarmList, GetSmartAlarmList.
- DataSync handlers, line 996+. Sleep-apnea state query; wheelchair-mode **write** if supported.
- `initializeAlarms()` overwrites alarms on first connection when `!supportsChangingAlarm()`.

Not sent at init: automatic HR, SpO2 and stress. These go only on a pref change (`onSendConfiguration`, about line 1360+).

**Implication for read-only tests:** a port that replays this init will push all the rows above. A read-only profile must stop after SupportedCommands/ExpandCapability, plus SetTime if wanted.

## 7. Tests and fixtures

Under `T/devices/huawei/`:
- `TestHuaweiPacket.java` (383 lines): frame parse/serialize, sliced and unsliced, encrypted and unencrypted.
- `TestHuaweiTLV.java` (532), `TestVarInt.java` (72), `TestHuaweiCrypto.java` (77, nonce only).
- `TestHuaweiTruSleepParser.java` (229): sleep_state and PPG/ACC data vectors.
- `packets/TestDeviceConfig.java` (533): LinkParams, SupportedServices/Commands, Time, ProductInfo, Bond, BondParams, Auth, BatteryLevel (incl. the Band 10 "not reported" vector).
- `packets/TestFitnessData.java` (502): MessageCount/Data for sleep and step, step single-byte, TruSleep request, SpO2 data.
- `packets/TestWorkout.java` (464), and TestAlarms, TestNotifications, TestMusicControl, TestFindPhone, TestCalls, TestLocaleConfig, TestWorkMode, TestDisconnectNotification.

Under `T/service/devices/huawei/`: TestHiChainPakeUtils (Honor PAKE only), TestResponseManager, TestDebugRequestParser, TestHuaweiSupportProvider, HuaweiActivityTrackMergeTest.

Huawei tests total about 5,250 lines.

**FACT:** the tests use a stub `ParamsProvider` with an all-zero 16-byte secret key and an all-zero IV. Encrypted vectors are therefore deterministic and **directly reusable as TS fixtures** for CRC, framing, TLV, AES-CBC and the packet codecs.

Band 10-specific fixtures: only `testBatteryLevelResponseNotReported` and the BluetoothNameTest name. There are no Band 10 captures. No HiChain (non-PAKE) end-to-end vectors were seen.

## 8. Size to port

| Area | Files | Lines |
|---|---|---|
| `D/packets/` | 32 | 10,487 (DeviceConfig alone 2,225) |
| `D/` all (incl. ~100 coordinator dirs, parsers, sample providers) | 142 | 24,494 |
| `S/` all | 235 | 32,555 |
| `S/requests/` | 169 | 11,953 |
| `S/p2p/` | 24 | 4,415 |
| `S/datasync/` | 12 | 1,609 |

Core needed for a minimal read-only TS port (INFERENCE): HuaweiPacket + TLV + Crypto + CRC (about 2k lines), the needed parts of DeviceConfig and FitnessData (about 3k), the auth requests (about 700), the file download manager plus 0A/2C packets (about 1.6k), and the TruSleep/sequence parsers (about 1.1k). That is roughly **8-10k Java lines**, before workouts and P2P.

AGPL note (INFERENCE): a direct TS port is a derivative work and must remain AGPLv3-compatible.
