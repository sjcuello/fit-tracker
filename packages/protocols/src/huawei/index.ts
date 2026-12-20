// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Huawei LPv2 codec (framing, slices, CRC, TLV, payload encryption) and authentication (HiChain).
// Ported to TypeScript from Gadgetbridge (https://codeberg.org/Freeyourgadget/Gadgetbridge),
// revision b7bbf2c3b58bac46f7403ffbac421506d2b4428c, files devices/huawei/HuaweiPacket.java,
// HuaweiTLV.java, HuaweiCrypto.java, packets/DeviceConfig.java, util/CheckSums.java, util/CryptoUtils.java
// and service/devices/huawei/HuaweiSupportProvider.java, requests/GetHiChainRequest.java, requests/Request.java.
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
  discoverCapabilities,
  expandCapabilityRequest,
  hasExpandCapability,
  parseBatteryLevel,
  parseProductInfo,
  parseSupportedCommands,
  parseSupportedServices,
  productInfoRequest,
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
export { HICHAIN_COMMAND_ID, HICHAIN_GROUP_ID, runHiChain, type HiChainDeps, type HiChainResult, type HiChainRun } from './hichain.ts';
export { HuaweiCodecError, type HuaweiCodecErrorCode } from './errors.ts';
export { decodeMessage, encodeMessage, type DecodedMessage, type EncodeOptions } from './message.ts';
export { HuaweiLink, type BleTransport, type LinkDeps } from './link.ts';
export { FrameReassembler, hasRawPayload, serializeFrames, type Message, type ReassemblyResult } from './packet.ts';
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
