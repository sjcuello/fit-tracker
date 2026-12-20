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
  pinCodeRequest,
  securityNegotiationRequest,
  type AuthDeps,
  type AuthExchange,
  type AuthOptions,
  type AuthRequest,
  type AuthResult,
  type LinkParams,
} from './auth.ts';
export {
  BATTERY_LEVEL_COMMAND_ID,
  COMMANDS_PER_SERVICE,
  KNOWN_SERVICES,
  PRODUCT_INFO_COMMAND_ID,
  batteryLevelRequest,
  batteryPercent,
  discoverCapabilities,
  expandCapabilityRequest,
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
  aesMode,
  decryptIfEncrypted,
  decryptRaw,
  defaultRandomBytes,
  encryptPayload,
  nextIv,
  type AesCipher,
  type AesMode,
  type CryptoSession,
  type HashFunctions,
  type RandomBytes,
} from './crypto.ts';
export {
  FITNESS_SERVICE_ID,
  FITNESS_TOTALS_ID,
  STEP_COUNT_ID,
  STEP_DATA_ID,
  AUTOMATIC_HEART_RATE_ID,
  enableAutomaticHeartRate,
  fetchStepRecords,
  fitnessTotalsRequest,
  parseFitnessTotals,
  parseMessageCount,
  parseStepData,
  stepCountRequest,
  stepDataRequest,
  type StepRecord,
  type StepSample,
} from './fitness.ts';
export {
  HICHAIN_COMMAND_ID,
  HICHAIN_GROUP_ID,
  runHiChain,
  type HiChainDeps,
  type HiChainResult,
  type HiChainRun,
} from './hichain.ts';
export {
  FILE_DOWNLOAD_SERVICE_ID,
  FILE_TYPE,
  SLEEP_DETAILS_DICT_ID,
  downloadFile,
  fileCompleteRequest,
  fileDownloadInitRequest,
  fileInfoRequest,
  parseFileBlock,
  parseFileDownloadInit,
  parseFileInfo,
  requestBlockRequest,
  sleepDetailsFileRequest,
  type FileBlock,
  type FileDownloadInit,
  type FileInfo,
  type FileLink,
  type FileRequest,
} from './file-download.ts';
export { HuaweiCodecError, type HuaweiCodecErrorCode } from './errors.ts';
export {
  decodeMessage,
  encodeMessage,
  type DecodedMessage,
  type EncodeOptions,
} from './message.ts';
export {
  HuaweiLink,
  type BleTransport,
  type LinkDeps,
  type MessageListener,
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
  type SequenceFile,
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
  extendedAccountRequest,
  reverseCapabilitiesRequest,
  settingRelatedRequest,
  setTimeRequest,
  setupDevice,
  setupDeviceStatusRequest,
  wearStatusRequest,
  type PhoneClock,
  type SetupStepResult,
} from './device-setup.ts';
