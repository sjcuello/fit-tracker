// SPDX-License-Identifier: AGPL-3.0-or-later
// Stress (RRI) file, ported from Gadgetbridge devices/huawei/HuaweiStressParser.java
// and service/devices/huawei/HuaweiFileDownloadManager.java @ b7bbf2c3b. See ./index.ts for attribution.

import { FILE_TYPE, type FileRequest } from './file-download.ts';

export const rriFileRequest = (startTime: number, endTime: number): FileRequest => ({
  filename: 'rrisqi_data.bin',
  fileType: FILE_TYPE.rri,
  startTime,
  endTime,
});

export interface StressEntry {
  /** Unix seconds. */
  startTime: number;
  endTime: number;
  algorithm: number;
  score: number;
  level: number;
}

export interface RriFile {
  version: number;
  /** Empty when the version is not 3, the only one known. */
  entries: StressEntry[];
}

const HEADER = 48;
const ENTRY = 66;

/** Big-endian: header (size u64, bitmap u16, version u16, reserved to 48), then 66-byte entries. */
export function parseRri(data: Uint8Array): RriFile | undefined {
  if (data.length < HEADER) return undefined;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const version = view.getUint16(10);
  const entries: StressEntry[] = [];
  if (version === 3) {
    for (let at = HEADER; at + ENTRY <= data.length; at += ENTRY) {
      const startTime = view.getUint32(at);
      const endTime = view.getUint32(at + 4);
      if (startTime === 0 || endTime === 0) continue;
      // ponytail: the 12 float features after the flags are skipped; read them when the lab needs them
      entries.push({ startTime, endTime, algorithm: view.getUint32(at + 8), score: view.getUint8(at + 12), level: view.getUint8(at + 13) });
    }
    entries.sort((a, b) => a.endTime - b.endTime);
  }
  return { version, entries };
}
