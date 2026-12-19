// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge util/CheckSums.java (getCRC16) @ b7bbf2c3b.
// Huawei frames use it with init 0x0000, i.e. CRC-16/XMODEM.

export function crc16Xmodem(data: Uint8Array, init = 0x0000): number {
  let crc = init;
  for (const byte of data) {
    crc = ((crc >>> 8) | (crc << 8)) & 0xffff;
    crc ^= byte;
    crc ^= (crc & 0xff) >> 4;
    crc ^= (crc << 12) & 0xffff;
    crc ^= ((crc & 0xff) << 5) & 0xffff;
  }
  return crc & 0xffff;
}
