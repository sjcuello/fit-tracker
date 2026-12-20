// SPDX-License-Identifier: AGPL-3.0-or-later
// Part of the Huawei LPv2 codec ported from Gadgetbridge (see ./index.ts for attribution).

export type HuaweiCodecErrorCode =
  | 'BAD_MAGIC'
  | 'BAD_LENGTH'
  | 'BAD_CHECKSUM'
  | 'SLICE_OUT_OF_ORDER'
  | 'MESSAGE_TOO_LARGE'
  | 'MALFORMED_VARINT'
  | 'MALFORMED_TLV'
  | 'VALUE_OUT_OF_RANGE'
  | 'MISSING_KEY'
  | 'CRYPTO'
  | 'AUTH_FAILED'
  | 'AUTH_UNSUPPORTED'
  | 'TIMEOUT'
  | 'LINK_CLOSED'
  | 'FILE_DOWNLOAD'
  | 'MALFORMED_SEQUENCE'
  | 'COMMAND_REJECTED';

export class HuaweiCodecError extends Error {
  public readonly code: HuaweiCodecErrorCode;

  public constructor(code: HuaweiCodecErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'HuaweiCodecError';
    this.code = code;
  }
}
