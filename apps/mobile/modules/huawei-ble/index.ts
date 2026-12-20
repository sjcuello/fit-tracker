import type { BleTransport } from '@fit-tracker/protocols/huawei';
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
};

declare class HuaweiBleModule extends NativeModule<Events> {
  startScan(): void;
  stopScan(): void;
  /** Resolves with the negotiated MTU. */
  connect(address: string): Promise<number>;
  write(frame: Uint8Array): Promise<void>;
  disconnect(): void;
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
