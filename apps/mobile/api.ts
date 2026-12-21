// The API and the session of this phone. The token lives in the Keystore-backed store: never log it.

import {
  apiErrorSchema,
  devSessionSchema,
  loginResultSchema,
  meSchema,
  preferencesSchema,
  profileSchema,
  type Preferences,
  type Profile,
} from '@fit-tracker/contracts';

import { secureStore } from './modules/huawei-ble';

/**
 * Fixed when bundling: the tailnet name of the Mac (ADR 0011), or else the phone's own loopback,
 * which `adb reverse tcp:3000 tcp:3000` takes to the Mac over USB.
 */
const API_URL =
  (process.env.EXPO_PUBLIC_API_URL as string | undefined) || 'http://127.0.0.1:3000';
const TIMEOUT_MS = 30_000;
const SESSION_KEY = 'api.session';

export interface Session {
  token: string;
  userId: string;
  name: string;
  /** Invented development user: never receives readings of the band. */
  synthetic: boolean;
}

async function request(path: string, init: { body?: string; token?: string; method?: 'PUT' | 'PATCH' }) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(API_URL + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: {
        'content-type': 'application/json',
        ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body,
      signal: abort.signal,
      // The token is explicit: no cookie of this API may travel with it.
      credentials: 'omit',
    });
    const retryAfter = Number(response.headers.get('retry-after'));
    return {
      status: response.status,
      body: (await response.json().catch(() => undefined)) as unknown,
      ...(retryAfter > 0 ? { retryAfterMs: retryAfter * 1000 } : {}),
    };
  } finally {
    clearTimeout(timer);
  }
}

export const explain = ({ status, body }: { status: number; body?: unknown }) => {
  const code = apiErrorSchema.safeParse(body).data?.code;
  return `La API respondió ${status}${code ? ` (${code})` : ''}`;
};

/** A session the server refuses is forgotten, so the screen asks to log in again. */
export const authorizedPost = (session: Session) => async (path: string, body: string) => {
  const response = await request(path, { body, token: session.token });
  if (response.status === 401) await secureStore.delete(SESSION_KEY);
  return response;
};

export async function storedSession(): Promise<Session | undefined> {
  const stored = await secureStore.get(SESSION_KEY);
  return stored && (JSON.parse(new TextDecoder().decode(stored)) as Session);
}

async function open(path: string, credentials: object, synthetic: boolean): Promise<Session> {
  const offline = () => {
    throw new Error('Sin conexión con la API');
  };
  const answer = await request(path, { body: JSON.stringify(credentials) }).catch(offline);
  if (answer.status === 401) throw new Error('Usuario o contraseña incorrectos');
  if (answer.status === 400) throw new Error('Revisá el usuario: de 3 a 32 letras sin acento, números, punto o guion');
  if (answer.status === 429)
    throw new Error(`Demasiados intentos. Probá de nuevo en ${Math.ceil((answer.retryAfterMs ?? 0) / 60_000)} min`);
  const result = loginResultSchema.or(devSessionSchema).safeParse(answer.body);
  const token = result.data?.accessToken;
  if (answer.status !== 200 || !token) throw new Error(explain(answer));
  const me = await request('/v1/me', { token }).catch(offline);
  if (me.status !== 200) throw new Error(explain(me));
  const { id, displayName } = meSchema.parse(me.body);
  const session = { token, userId: id, name: displayName, synthetic };
  await secureStore.set(SESSION_KEY, new TextEncoder().encode(JSON.stringify(session)));
  return session;
}

export const login = (username: string, password: string) =>
  open('/v1/auth/login', { username, password, transport: 'token' }, false);

/** The synthetic account: no password, and it expires after an hour. */
export const loginAsAlice = () => open('/v1/auth/dev/login', { user: 'alice' }, true);

/** Forgets the session only after the server closed it, or no longer had it. */
export async function logout(session: Session): Promise<void> {
  const { status } = await request('/v1/auth/logout', { body: '{}', token: session.token }).catch(() => {
    throw new Error('Sin conexión con la API: la sesión sigue abierta');
  });
  if (status !== 204 && status !== 401) throw new Error(`La API respondió ${status}: la sesión sigue abierta`);
  await secureStore.delete(SESSION_KEY);
}

/** The preferences of this account (ADR 0012). Throws without a connection or on any answer but 200. */
export async function preferences(session: Session, change?: Preferences): Promise<Preferences> {
  const answer = await request('/v1/me/preferences', {
    token: session.token,
    ...(change ? { method: 'PUT' as const, body: JSON.stringify(change) } : {}),
  });
  if (answer.status !== 200) throw new Error(explain(answer));
  return preferencesSchema.parse(answer.body);
}

/**
 * Tells the API the band was unpaired or paired again on this phone (change device-unpaired-state). Throws without a
 * connection or on any answer but 200.
 */
export async function setDevicePaired(session: Session, deviceId: string, paired: boolean): Promise<void> {
  const answer = await request(`/v1/devices/${deviceId}`, { token: session.token, method: 'PATCH', body: JSON.stringify({ paired }) });
  if (answer.status !== 200) throw new Error(explain(answer));
}

/** The profile of this account. Throws without a connection or on any answer but 200: nothing is kept here. */
export async function profile(session: Session, change?: Profile): Promise<Profile> {
  const answer = await request('/v1/me/profile', {
    token: session.token,
    ...(change ? { method: 'PUT' as const, body: JSON.stringify(change) } : {}),
  });
  if (answer.status !== 200) throw new Error(explain(answer));
  return profileSchema.parse(answer.body);
}
