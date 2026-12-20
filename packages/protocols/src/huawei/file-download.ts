// SPDX-License-Identifier: AGPL-3.0-or-later
// File download over service 0x2C ("new sync"), ported from Gadgetbridge
// devices/huawei/packets/FileDownloadService2C.java and service/devices/huawei/HuaweiFileDownloadManager.java
// @ b7bbf2c3b. See ./index.ts for attribution.

import type { AuthRequest, AuthExchange } from './auth.ts';
import { HuaweiCodecError } from './errors.ts';
import type { MessageListener } from './link.ts';
import { getBool, getString, getUint, tlvValue, type Tlv } from './tlv.ts';

export const FILE_DOWNLOAD_SERVICE_ID = 0x2c;
const INIT_ID = 0x01;
const INFO_ID = 0x03;
const REQUEST_BLOCK_ID = 0x04;
const BLOCK_ID = 0x05;
const COMPLETE_ID = 0x06;
const TIMEOUT_MS = 5000;
const STATUS_OK = 100_000; // 0x000186A0
const FILE_SIZE_INVALID = 0xffffffff;

/** File type ids of 0x2C (FileDownloadService2C.FileType). */
export const FILE_TYPE = {
  sleepState: 0x0e,
  sleepData: 0x0f,
  rri: 0x10,
  gps: 0x11,
  pdr: 0x12,
  sequenceData: 0x16,
  ecgAnalysis: 0x18,
} as const;

/** Dictionary class of the sleep summary (Huawei Health SLEEP_DETAILS). */
export const SLEEP_DETAILS_DICT_ID = 700_013;

export interface FileRequest {
  filename: string;
  fileType: number;
  /** Unix seconds. */
  startTime: number;
  endTime: number;
  /** Only for sequence_data (file type 0x16). */
  dictId?: number;
}

/** What the download needs from HuaweiLink. */
export interface FileLink {
  exchange: AuthExchange;
  send(request: Omit<AuthRequest, 'timeoutMs'>): Promise<void>;
  onUnsolicited(listener: MessageListener): () => void;
}

export function fileDownloadInitRequest({ filename, fileType, startTime, endTime, dictId }: FileRequest): Tlv {
  const tlv = [
    { tag: 0x01, value: tlvValue.string(filename) },
    { tag: 0x02, value: tlvValue.u8(fileType) },
    { tag: 0x05, value: tlvValue.u32(startTime) },
    { tag: 0x06, value: tlvValue.u32(endTime) },
  ];
  if (dictId && fileType === FILE_TYPE.sequenceData) tlv.push({ tag: 0x0c, value: tlvValue.u32(dictId) });
  return tlv;
}

export interface FileDownloadInit {
  filename?: string;
  fileType?: number;
  fileId: number;
  fileSize: number;
}

/**
 * The band may send status tag 0x7F together with the metadata (observed on Band 10 by Huawhoop,
 * FINDINGS.md): 100000 is OK; anything else is an error even if other tags are present.
 */
export function parseFileDownloadInit(tlv: Tlv): FileDownloadInit {
  const status = getUint(tlv, 0x7f);
  if (status !== undefined && status !== STATUS_OK) {
    throw new HuaweiCodecError('FILE_DOWNLOAD', `File download refused with status ${status}`);
  }
  const fileId = getUint(tlv, 0x03);
  const fileSize = getUint(tlv, 0x04);
  if (fileId === undefined || fileSize === undefined) {
    throw new HuaweiCodecError('FILE_DOWNLOAD', 'File download init without file id or size');
  }
  // 0xFFFFFFFF comes with an error status when there is no such file (HuaweiFileDownloadManager).
  if (fileSize === FILE_SIZE_INVALID) throw new HuaweiCodecError('FILE_DOWNLOAD', 'Band reported an invalid file size');
  return { filename: getString(tlv, 0x01), fileType: getUint(tlv, 0x02), fileId, fileSize };
}

export const fileInfoRequest = (fileId: number): Tlv => [
  { tag: 0x01, value: tlvValue.u8(fileId) },
  ...[0x02, 0x03, 0x04, 0x05].map((tag) => ({ tag, value: new Uint8Array(0) })),
];

export interface FileInfo {
  fileId: number;
  /** Seconds to wait for the next chunk (unit unconfirmed upstream). */
  timeout: number;
  /** Size of each 0x2C/0x05 chunk. */
  burstSize?: number;
  /** Bytes per 0x2C/0x04 request. */
  maxBlockSize: number;
  /** True when 0x2C/0x04 must go unencrypted. */
  noEncrypt: boolean;
}

export function parseFileInfo(tlv: Tlv): FileInfo {
  const fileId = getUint(tlv, 0x01);
  const maxBlockSize = getUint(tlv, 0x04);
  if (fileId === undefined || !maxBlockSize) throw new HuaweiCodecError('FILE_DOWNLOAD', 'File info without file id or block size');
  return {
    fileId,
    timeout: getUint(tlv, 0x02) ?? 0,
    burstSize: getUint(tlv, 0x03),
    maxBlockSize,
    noEncrypt: getBool(tlv, 0x05) ?? false,
  };
}

export function requestBlockRequest(fileId: number, offset: number, size: number, fileType: number, dictId?: number): Tlv {
  const tlv = [
    { tag: 0x01, value: tlvValue.u8(fileId) },
    { tag: 0x02, value: tlvValue.u32(offset) },
    { tag: 0x03, value: tlvValue.u32(size) },
  ];
  if (dictId && fileType === FILE_TYPE.sequenceData) tlv.push({ tag: 0x04, value: tlvValue.u32(dictId) });
  return tlv;
}

export interface FileBlock {
  fileId: number;
  offset: number;
  data: Uint8Array;
}

/** Body of 0x2C/0x05, already decrypted by decodeMessage: fileId u8, offset u32 BE, one unknown byte, data. */
export function parseFileBlock(payload: Uint8Array): FileBlock {
  if (payload.length < 6) throw new HuaweiCodecError('FILE_DOWNLOAD', `File block of ${payload.length} bytes`);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  return { fileId: view.getUint8(0), offset: view.getUint32(1), data: payload.slice(6) };
}

/** Status 1: received (GB sends 2 when a SHA-256 check fails; not used for these files). */
export const fileCompleteRequest = (fileId: number, status = 1): Tlv => [
  { tag: 0x01, value: tlvValue.u8(fileId) },
  { tag: 0x02, value: tlvValue.u8(status) },
];

/**
 * Downloads one file: init, info, then block requests until fileSize bytes arrived as 0x2C/0x05
 * chunks, then complete. Read-only for the band. Returns an empty array when the band has no data.
 */
export async function downloadFile(link: FileLink, file: FileRequest): Promise<Uint8Array> {
  const request = (commandId: number, tlv: Tlv) =>
    link.exchange({ serviceId: FILE_DOWNLOAD_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: TIMEOUT_MS });
  const complete = (fileId: number) =>
    link.send({ serviceId: FILE_DOWNLOAD_SERVICE_ID, commandId: COMPLETE_ID, tlv: fileCompleteRequest(fileId), sliced: true });

  const init = parseFileDownloadInit(await request(INIT_ID, fileDownloadInitRequest(file)));
  if (init.filename !== undefined && init.filename !== file.filename) {
    throw new HuaweiCodecError('FILE_DOWNLOAD', `Band answered for ${init.filename}, not ${file.filename}`);
  }
  if (init.fileType !== undefined && init.fileType !== file.fileType) {
    throw new HuaweiCodecError('FILE_DOWNLOAD', `Band answered with file type ${init.fileType}, not ${file.fileType}`);
  }
  if (init.fileSize === 0) {
    await complete(init.fileId);
    return new Uint8Array(0);
  }
  const info = parseFileInfo(await request(INFO_ID, fileInfoRequest(init.fileId)));
  if (info.fileId !== init.fileId) throw new HuaweiCodecError('FILE_DOWNLOAD', `File info for file ${info.fileId}, not ${init.fileId}`);

  const buffer = new Uint8Array(init.fileSize);
  let received = 0;
  const chunkTimeoutMs = (info.timeout || 10) * 1000;
  while (received < init.fileSize) {
    const blockSize = Math.min(init.fileSize - received, info.maxBlockSize);
    const blockEnd = received + blockSize;
    await new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => fail(new HuaweiCodecError('TIMEOUT', `No file data after byte ${received} in ${chunkTimeoutMs} ms`)), chunkTimeoutMs);
      };
      const unsubscribe = link.onUnsolicited((message) => {
        if (message.serviceId !== FILE_DOWNLOAD_SERVICE_ID || message.commandId !== BLOCK_ID || message.kind !== 'raw') return;
        try {
          const block = parseFileBlock(message.payload);
          if (block.fileId !== init.fileId) throw new HuaweiCodecError('FILE_DOWNLOAD', `Chunk for file ${block.fileId}, not ${init.fileId}`);
          // GB appends without checking; a mismatch here means lost or reordered chunks.
          if (block.offset !== received) throw new HuaweiCodecError('FILE_DOWNLOAD', `Chunk at offset ${block.offset}, expected ${received}`);
          if (received + block.data.length > init.fileSize) throw new HuaweiCodecError('FILE_DOWNLOAD', 'File larger than announced');
          buffer.set(block.data, received);
          received += block.data.length;
          if (received >= blockEnd) done();
          else arm();
        } catch (error) {
          fail(error as Error);
        }
      });
      const done = () => {
        clearTimeout(timer);
        unsubscribe();
        resolve();
      };
      const fail = (error: Error) => {
        clearTimeout(timer);
        unsubscribe();
        reject(error);
      };
      arm();
      link
        .send({
          serviceId: FILE_DOWNLOAD_SERVICE_ID,
          commandId: REQUEST_BLOCK_ID,
          tlv: requestBlockRequest(init.fileId, received, blockSize, file.fileType, file.dictId),
          sliced: true,
          encrypt: !info.noEncrypt,
        })
        .catch(fail);
    });
  }
  await complete(init.fileId);
  return buffer;
}

export const sleepDetailsFileRequest = (startTime: number, endTime: number): FileRequest => ({
  filename: 'sequence_data',
  fileType: FILE_TYPE.sequenceData,
  startTime,
  endTime,
  dictId: SLEEP_DETAILS_DICT_ID,
});
