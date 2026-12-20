// SPDX-License-Identifier: AGPL-3.0-or-later
// Request/response loop over a BLE transport, after Gadgetbridge HuaweiSupportProvider / Request.java
// (write frames, wait for the matching service/command reply) @ b7bbf2c3b. See ./index.ts for attribution.

import type { AuthExchange, AuthRequest } from './auth.ts';
import type { AesCipher, CryptoSession, RandomBytes } from './crypto.ts';
import { HuaweiCodecError } from './errors.ts';
import { decodeMessage, encodeMessage, type DecodedMessage } from './message.ts';
import { FrameReassembler } from './packet.ts';
import type { Tlv } from './tlv.ts';

/**
 * The platform side (ADR 0003): a connected GATT link to service FE86 that writes to FE01 and
 * delivers FE02 notifications in order. One owner per band; the native side serializes GATT ops.
 */
export interface BleTransport {
  /** Resolves once the characteristic write is acknowledged. */
  write(frame: Uint8Array): Promise<void>;
  /** Returns the unsubscribe function. */
  onNotification(listener: (chunk: Uint8Array) => void): () => void;
}

export interface LinkDeps {
  cipher: AesCipher;
  randomBytes?: RandomBytes;
}

export type MessageListener = (message: DecodedMessage) => void;

interface Pending {
  serviceId: number;
  commandId: number;
  resolve: (tlv: Tlv) => void;
  reject: (error: Error) => void;
}

/**
 * Owns one band connection: one request in flight at a time, as upstream does. Until a session is
 * set every message goes in clear (authentication); afterwards requests are encrypted and
 * encrypted replies decrypted.
 */
export class HuaweiLink {
  readonly #transport: BleTransport;
  readonly #deps: LinkDeps;
  readonly #reassembler = new FrameReassembler();
  readonly #unsubscribe: () => void;
  #session: CryptoSession | undefined;
  #sliceSize: number | undefined;
  #pending: Pending | undefined;
  #queue: Promise<unknown> = Promise.resolve();
  readonly #listeners = new Set<MessageListener>();
  // Decoding is async (decryption): keep notification order.
  #inbound: Promise<void> = Promise.resolve();

  public constructor(transport: BleTransport, deps: LinkDeps) {
    this.#transport = transport;
    this.#deps = deps;
    this.#unsubscribe = transport.onNotification((chunk) => {
      this.#inbound = this.#inbound.then(() => this.#receive(chunk));
    });
  }

  /** Call after authenticate(): later requests are encrypted with it. */
  public setSession(session: CryptoSession, sliceSize: number): void {
    this.#session = session;
    this.#sliceSize = sliceSize;
  }

  public readonly exchange: AuthExchange = (request) => this.#enqueue(() => this.#send(request));

  /** Writes a request without waiting for a reply (e.g. file block requests: data arrives as 0x2C/0x05). */
  public send(request: Omit<AuthRequest, 'timeoutMs'>): Promise<void> {
    return this.#enqueue(async () => {
      for (const frame of await this.#encode(request)) await this.#transport.write(frame);
    });
  }

  /**
   * Band-initiated messages and replies nobody waits for (a late reply after a timeout, file
   * chunks). Returns the unsubscribe function.
   */
  public onUnsolicited(listener: MessageListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  public close(): void {
    this.#unsubscribe();
    this.#pending?.reject(new HuaweiCodecError('LINK_CLOSED', 'Link closed'));
    this.#pending = undefined;
  }

  #enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  #encode({ serviceId, commandId, tlv, sliced, encrypt }: Omit<AuthRequest, 'timeoutMs'>): Promise<Uint8Array[]> {
    const session = encrypt === false ? undefined : this.#session;
    return encodeMessage(serviceId, commandId, tlv, {
      sliced,
      sliceSize: this.#sliceSize,
      crypto: session && { session, cipher: this.#deps.cipher, randomBytes: this.#deps.randomBytes },
    });
  }

  async #send(request: AuthRequest): Promise<Tlv> {
    const { serviceId, commandId, timeoutMs } = request;
    const frames = await this.#encode(request);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reply = new Promise<Tlv>((resolve, reject) => {
      this.#pending = { serviceId, commandId, resolve, reject };
      timer = setTimeout(
        () => reject(new HuaweiCodecError('TIMEOUT', `No reply to 0x${hex(serviceId)}/0x${hex(commandId)} in ${timeoutMs} ms`)),
        timeoutMs,
      );
    });
    try {
      for (const frame of frames) await this.#transport.write(frame);
      return await reply;
    } finally {
      clearTimeout(timer);
      this.#pending = undefined;
    }
  }

  async #receive(chunk: Uint8Array): Promise<void> {
    for (const result of this.#reassembler.push(chunk)) {
      if (!result.ok) {
        // The reply this request waits for may be the broken frame: fail fast instead of timing out.
        this.#pending?.reject(result.error);
        continue;
      }
      let message: DecodedMessage;
      try {
        message = await decodeMessage(result.message, this.#session, this.#deps.cipher);
      } catch (error) {
        this.#pending?.reject(error as Error);
        continue;
      }
      const pending = this.#pending;
      if (pending && message.kind === 'tlv' && message.serviceId === pending.serviceId && message.commandId === pending.commandId) {
        this.#pending = undefined;
        pending.resolve(message.tlv);
      } else {
        for (const listener of this.#listeners) listener(message);
      }
    }
  }
}

const hex = (n: number) => n.toString(16).padStart(2, '0');
