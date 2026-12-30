// Health Connect, write only (change health-connect-workouts). This signature is the port: Android now, HealthKit on
// iOS later (ADR 0003).
import type { HealthPort, HealthType } from '@fit-tracker/storage';
import { requireNativeModule } from 'expo';

export type { HealthType };

interface HealthConnectModule extends HealthPort {
  availability(): 'available' | 'update_required' | 'unavailable';
  grantedTypes(): Promise<HealthType[]>;
  /** Opens Health Connect's permission screen; resolves with every type granted afterwards. */
  requestTypes(types: HealthType[]): Promise<HealthType[]>;
  /** Deletes what this app wrote of these types, nothing of other apps. */
  removeOurs(types: HealthType[]): Promise<void>;
  openedForPolicy(): boolean;
}

export const HealthConnect = requireNativeModule<HealthConnectModule>('HealthConnect');
