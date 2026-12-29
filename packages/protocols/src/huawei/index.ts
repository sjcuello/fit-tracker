// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Huawei LPv2 codec (framing, slices, CRC, TLV, payload encryption) and authentication (HiChain).
// Ported to TypeScript from Gadgetbridge (https://codeberg.org/Freeyourgadget/Gadgetbridge),
// revision b7bbf2c3b58bac46f7403ffbac421506d2b4428c, files devices/huawei/HuaweiPacket.java,
// HuaweiTLV.java, HuaweiCrypto.java, packets/DeviceConfig.java, util/CheckSums.java, util/CryptoUtils.java
// and service/devices/huawei/HuaweiSupportProvider.java, requests/GetHiChainRequest.java, requests/Request.java,
// packets/FileDownloadService2C.java, service/devices/huawei/HuaweiFileDownloadManager.java,
// HuaweiSequenceDataFileParser.java, HuaweiSequenceDataParserBase.java and HuaweiTrueSleepSequenceDataParser.java.
// Original copyright: Gadgetbridge contributors (Damien Gaignon, Martin.JM and others),
// licensed under the GNU Affero General Public License v3 or later. See ../../LICENSE.

export {
  authenticate,
  decryptPinCode,
  DEVICE_CONFIG_SERVICE_ID,
  generateDeviceUuid,
  hiChainAuthMode,
  isHiChainAuthType,
  linkParamsRequest,
  parseAuthType,
  parseLinkParams,
  securityNegotiationRequest,
  type AuthExchange,
  type AuthRequest,
  type LinkParams,
} from './auth.ts';
export {
  PRODUCT_INFO_COMMAND_ID,
  batteryLevelRequest,
  batteryPercent,
  discoverCapabilities,
  hasExpandCapability,
  parseBatteryLevel,
  parseProductInfo,
  parseSupportedCommands,
  parseSupportedServices,
  productInfoRequest,
  readBatteryPercent,
  supportedCommandsRequests,
  supportedServicesRequest,
  supportsCommand,
  type Capabilities,
  type ProductInfo,
} from './capabilities.ts';
export { crc16Xmodem } from './crc16.ts';
export {
  decryptIfEncrypted,
  decryptRaw,
  defaultRandomBytes,
  encryptPayload,
  nextIv,
  type AesCipher,
  type CryptoSession,
  type HashFunctions,
  type RandomBytes,
} from './crypto.ts';
export {
  FITNESS_SERVICE_ID,
  FITNESS_TOTALS_ID,
  AUTOMATIC_HEART_RATE_ID,
  AUTOMATIC_SPO2_ID,
  enableAutomaticHeartRate,
  enableAutomaticSpo2,
  fetchStepRecords,
  fitnessTotalsRequest,
  parseFitnessTotals,
  parseMessageCount,
  parseStepData,
  stepCountRequest,
  stepDataRequest,
  type StepSample,
} from './fitness.ts';
export {
  HICHAIN_COMMAND_ID,
  HICHAIN_GROUP_ID,
  fromHex,
  runHiChain,
} from './hichain.ts';
export {
  downloadFile,
  fileDownloadInitRequest,
  fileInfoRequest,
  parseFileBlock,
  parseFileDownloadInit,
  parseFileInfo,
  requestBlockRequest,
  sleepDetailsFileRequest,
  type FileLink,
} from './file-download.ts';
export { HuaweiCodecError, type HuaweiCodecErrorCode } from './errors.ts';
export {
  decodeMessage,
  encodeMessage,
  type DecodedMessage,
} from './message.ts';
export {
  HuaweiLink,
  type BleTransport,
} from './link.ts';
export {
  FrameReassembler,
  hasRawPayload,
  serializeFrames,
  type Message,
  type ReassemblyResult,
} from './packet.ts';
export {
  parseSequenceFile,
  parseSleepStages,
  parseSleepSummary,
  sleepStagesStart,
  type SequenceRecord,
  type SleepSegment,
  type SleepStage,
  type SleepSummary,
} from './sleep-sequence.ts';
export {
  getBool,
  getBytes,
  getNested,
  getString,
  getUint,
  parseTlv,
  serializeTlv,
  tlvValue,
  type Tlv,
  type TlvEntry,
} from './tlv.ts';
export { decodeVarInt, encodeVarInt } from './varint.ts';
export { webCryptoCipher, webCryptoHashes } from './webcrypto.ts';
export {
  acceptAgreementRequest,
  connectStatusRequest,
  setTimeRequest,
  setupDevice,
} from './device-setup.ts';
export {
  WORKOUT_COUNT_ID,
  WORKOUT_SERVICE_ID,
  WORKOUT_TOTALS_ID,
  parseWorkoutCount,
  parseWorkoutTotals,
  workoutCountRequest,
  workoutTotalsRequest,
  type WorkoutNumber,
  type WorkoutTotals,
} from './workout.ts';
export { parseRri, rriFileRequest, type RriFile, type StressEntry } from './stress.ts';
export { DATA_SYNC_CONFIG_ID, DATA_SYNC_SERVICE_ID, GOAL_CONFIG_IDS, goalRequest, parseGoals, type Goal, type GoalKind } from './goals.ts';
export {
  AUTOMATIC_STRESS_ID,
  DATA_SYNC_CONFIG_CAPABILITY_BIT,
  EMOTION_CAPABILITY_BIT,
  RRI_DATA_ID,
  RRI_TEST_SERVICE_ID,
  STRESS_SERVICE_ID,
  measureRri,
  parseRriData,
  setAutomaticStress,
  stressCalibration,
  type RriMeasurement,
  type StressCalibration,
} from './stress-calibration.ts';
export {
  WEATHER_SERVICE_ID,
  WEATHER_UV_CAPABILITY_BIT,
  beaufort,
  currentWeatherRequest,
  huaweiIcon,
  sendWeather,
  weatherForecastRequest,
  type WeatherReport,
  type WeatherSettings,
  type WeatherStep,
} from './weather.ts';
