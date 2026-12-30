import type { AesCipher, BleTransport, HashFunctions, RandomBytes } from '@fit-tracker/protocols/huawei';
import { NativeModule, requireNativeModule } from 'expo';

export interface ScanResult {
  address: string;
  name: string | null;
  rssi: number;
}

type Events = {
  onScanResult(result: ScanResult): void;
  onScanFailed(event: { errorCode: number }): void;
  onNotification(event: { value: Uint8Array }): void;
  onDisconnect(event: { status: number }): void;
  /** While the link is held: music started or stopped on the phone. */
  onMusicChange(event: { playing: boolean }): void;
};

declare class HuaweiBleModule extends NativeModule<Events> {
  startScan(): void;
  stopScan(): void;
  /** Resolves with the negotiated MTU. */
  connect(address: string): Promise<number>;
  write(frame: Uint8Array): Promise<void>;
  disconnect(): void;
  /** Prototype (band-live-link): foreground service with a fixed notification, so the process outlives the screen. */
  startKeepAlive(): void;
  stopKeepAlive(): void;
  /** In progress with a chronometer from startMs, or (without it) the finished summary; false if notifications are off. */
  workoutNotification(title: string, text: string, startMs?: number): boolean;
  /** Removes the "in progress" notification if it shows; true when it did. A finished summary stays. */
  cancelWorkoutInProgress(): boolean;
  /** Prototype (band-live-link): an Android media key code (KeyEvent.KEYCODE_MEDIA_*) to the app that plays. */
  mediaKey(keyCode: number): void;
  setMusicVolume(volume: number): void;
  adjustMusicVolume(up: boolean): void;
  musicState(): { playing: boolean; volume: number; maxVolume: number };
}

export const HuaweiBle = requireNativeModule<HuaweiBleModule>('HuaweiBle');

/** Android BleTransport (ADR 0004) over the connected band. */
export const androidBleTransport: BleTransport = {
  write: (frame) => HuaweiBle.write(frame),
  onNotification(listener) {
    const subscription = HuaweiBle.addListener('onNotification', ({ value }) => listener(new Uint8Array(value)));
    return () => subscription.remove();
  },
};

declare class HuaweiCryptoModule extends NativeModule {
  aes(encrypt: boolean, mode: string, data: Uint8Array, key: Uint8Array, iv: Uint8Array, aad: Uint8Array | null): Promise<Uint8Array>;
  sha256(data: Uint8Array): Promise<Uint8Array>;
  hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array>;
  hkdfSha256(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array>;
  randomBytes(length: number): Uint8Array;
  secureSet(name: string, value: Uint8Array): Promise<void>;
  secureGet(name: string): Promise<Uint8Array | null>;
  secureDelete(name: string): Promise<void>;
}

const HuaweiCrypto = requireNativeModule<HuaweiCryptoModule>('HuaweiCrypto');
const bytes = async (result: Promise<Uint8Array>) => new Uint8Array(await result);

/** Hermes has no WebCrypto: AES, hashes and randomness come from the platform (ADR 0003). */
export const nativeCipher: AesCipher = {
  encrypt: (mode, data, key, iv, aad) => bytes(HuaweiCrypto.aes(true, mode, data, key, iv, aad ?? null)),
  decrypt: (mode, data, key, iv, aad) => bytes(HuaweiCrypto.aes(false, mode, data, key, iv, aad ?? null)),
};

export const nativeHashes: HashFunctions = {
  sha256: (data) => bytes(HuaweiCrypto.sha256(data)),
  hmacSha256: (key, data) => bytes(HuaweiCrypto.hmacSha256(key, data)),
  hkdfSha256: (ikm, salt, info, length) => bytes(HuaweiCrypto.hkdfSha256(ikm, salt, info, length)),
};

export const nativeRandomBytes: RandomBytes = (length) => new Uint8Array(HuaweiCrypto.randomBytes(length));

/** Secrets (authToken, deviceUuid) encrypted with an Android Keystore key. Never log the values. */
export const secureStore = {
  set: (name: string, value: Uint8Array) => HuaweiCrypto.secureSet(name, value),
  get: async (name: string) => {
    const value = await HuaweiCrypto.secureGet(name);
    return value === null ? undefined : new Uint8Array(value);
  },
  delete: (name: string) => HuaweiCrypto.secureDelete(name),
};
