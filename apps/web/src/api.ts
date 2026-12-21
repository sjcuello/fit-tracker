import {
  apiErrorSchema,
  dataDeletionResultSchema,
  DELETION_PHRASE,
  dailySummarySchema,
  deviceSchema,
  devSessionSchema,
  loginResultSchema,
  meSchema,
  preferencesSchema,
  profileSchema,
  sleepNightsSchema,
  syncStatusSchema,
  timeseriesSchema,
  workoutsSchema,
  type DevUser,
  type Metric,
  type Preferences,
  type Profile,
  type SleepNight,
  type TimeseriesQuery,
} from '@fit-tracker/contracts';

import type { Point } from './day.ts';

/** What the person can do about it: log in again, start the API, or report the request id. */
export class ApiFailure extends Error {
  public readonly kind: 'unauthenticated' | 'unreachable' | 'rejected';
  /** The HTTP status, when the API answered. */
  public readonly status?: number;
  public constructor(
    kind: ApiFailure['kind'],
    message: string,
    status?: number,
  ) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function call<T>(
  schema: { parse(value: unknown): T },
  path: string,
  init: RequestInit,
): Promise<T> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(path, init);
    body = response.status === 204 ? undefined : await response.json();
  } catch (error) {
    if (init.signal?.aborted) throw error;
    // No connection, or the answer of the proxy when the API is down.
    throw new ApiFailure('unreachable', 'La API no responde.');
  }
  if (response.ok) return schema.parse(body);
  throw refusal(response, body);
}

function refusal(response: Response, body: unknown): ApiFailure {
  if (response.status === 401)
    return new ApiFailure('unauthenticated', 'La sesión no es válida.', 401);
  if (response.status === 429) {
    const minutes = Math.ceil(Number(response.headers.get('retry-after')) / 60);
    return new ApiFailure(
      'rejected',
      `Demasiados intentos. Probá de nuevo en ${minutes} min.`,
      429,
    );
  }
  const id = apiErrorSchema.safeParse(body).data?.requestId;
  return new ApiFailure(
    'rejected',
    `La API respondió ${response.status}${id ? ` (pedido ${id})` : ''}.`,
    response.status,
  );
}

const get = <T>(
  schema: { parse(value: unknown): T },
  path: string,
  token?: string,
  signal?: AbortSignal,
) =>
  call(schema, path, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    signal,
  });

const post = <T>(
  schema: { parse(value: unknown): T },
  path: string,
  body: object,
) =>
  call(schema, path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Without a token, the one of the session cookie: this code never sees it. */
export async function openSession(token?: string) {
  const [me, devices] = await Promise.all([
    get(meSchema, '/v1/me', token),
    get(deviceSchema.array(), '/v1/devices', token),
  ]);
  return { token, me, devices };
}
export type Session = Awaited<ReturnType<typeof openSession>>;

export async function login(username: string, password: string) {
  await post(loginResultSchema, '/v1/auth/login', {
    username,
    password,
    transport: 'cookie',
  });
  return openSession();
}

/** The token of a synthetic user lives only in memory: reloading the page forgets it. */
export async function devLogin(user: DevUser) {
  const { accessToken } = await post(devSessionSchema, '/v1/auth/dev/login', {
    user,
  });
  return openSession(accessToken);
}

/** Resolves only when the server has closed it, or no longer had it. */
export async function logout({ token }: Session): Promise<void> {
  if (token) return;
  try {
    await post({ parse: () => undefined }, '/v1/auth/logout', {});
  } catch (error) {
    if (!(error instanceof ApiFailure && error.kind === 'unauthenticated'))
      throw error;
  }
}

/**
 * Reads the preferences, or saves them when given. Undefined when the API does not have the
 * endpoint yet (404): the local copy is enough until then.
 */
export async function preferences(
  token: string | undefined,
  change?: Preferences,
): Promise<Preferences | undefined> {
  const auth: Record<string, string> = token
    ? { authorization: `Bearer ${token}` }
    : {};
  try {
    if (!change)
      return await get(preferencesSchema, '/v1/me/preferences', token);
    // The answer of the PUT is not needed: the choice is already applied.
    await call({ parse: () => undefined }, '/v1/me/preferences', {
      method: 'PUT',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify(change),
    });
    return change;
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 404) return undefined;
    throw error;
  }
}

/** All the pages of one metric in [from, to). */
export async function timeseries(
  token: string | undefined,
  metric: Metric,
  query: Pick<TimeseriesQuery, 'deviceId' | 'source'>,
  range: { from: number; to: number },
  signal: AbortSignal,
): Promise<Point[]> {
  const points: Point[] = [];
  const to = new Date(range.to).toISOString();
  let from: string | undefined = new Date(range.from).toISOString();
  while (from) {
    const params = new URLSearchParams({ ...query, metric, from, to });
    const page: ReturnType<typeof timeseriesSchema.parse> = await get(
      timeseriesSchema,
      `/v1/metrics/timeseries?${params}`,
      token,
      signal,
    );
    for (const p of page.points)
      points.push({ at: Date.parse(p.startAt), value: p.value });
    from = page.nextFrom;
  }
  return points;
}

/** All the nights that end in [from, to). */
/** The workouts that start in the range; the API caps it at 31 days, so one page is enough. */
export const workouts = (
  token: string | undefined,
  query: Pick<TimeseriesQuery, 'deviceId' | 'source'>,
  range: { from: number; to: number },
  signal: AbortSignal,
) =>
  get(
    workoutsSchema,
    `/v1/workouts?${new URLSearchParams({
      ...query,
      from: new Date(range.from).toISOString(),
      to: new Date(range.to).toISOString(),
    })}`,
    token,
    signal,
  ).then(page => page.workouts);

export async function sleepNights(
  token: string | undefined,
  query: Pick<TimeseriesQuery, 'deviceId' | 'source'>,
  range: { from: number; to: number },
  signal: AbortSignal,
): Promise<SleepNight[]> {
  const nights: SleepNight[] = [];
  const params = new URLSearchParams({
    ...query,
    from: new Date(range.from).toISOString(),
    to: new Date(range.to).toISOString(),
  });
  let cursor: string | undefined;
  do {
    if (cursor) params.set('cursor', cursor);
    const page: ReturnType<typeof sleepNightsSchema.parse> = await get(
      sleepNightsSchema,
      `/v1/sleep/sessions?${params}`,
      token,
      signal,
    );
    nights.push(...page.sessions);
    cursor = page.nextCursor;
  } while (cursor);
  return nights;
}

/** One entry per local day of [from, to), cut by the API in the zone of the user. */
export const dailySummary = (
  token: string | undefined,
  query: Pick<TimeseriesQuery, 'deviceId' | 'source'>,
  range: { from: string; to: string },
  signal: AbortSignal,
) =>
  get(
    dailySummarySchema,
    `/v1/metrics/daily?${new URLSearchParams({ ...query, ...range })}`,
    token,
    signal,
  );

/** Every record of the account, as the file the API builds. Not parsed: it can be large. */
export async function exportData(token: string | undefined): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch('/v1/export', {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (response.ok) return await response.blob();
  } catch {
    // Also a download cut short: the server closes the connection rather than end a broken file.
    throw new ApiFailure(
      'unreachable',
      'La API no responde o cortó la descarga.',
    );
  }
  throw refusal(response, await response.json().catch(() => undefined));
}

/** Reads the profile, or replaces it when given and returns what the API kept. */
export function profile(token: string | undefined, change?: Profile) {
  if (!change) return get(profileSchema, '/v1/me/profile', token);
  return call(profileSchema, '/v1/me/profile', {
    method: 'PUT',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
    },
    body: JSON.stringify(change),
  });
}

/** Deletes the health data of the account; the phrase is the confirmation the API asks for. */
export function deleteData(token: string | undefined) {
  return call(dataDeletionResultSchema, '/v1/me/data/delete', {
    method: 'POST',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
    },
    body: JSON.stringify({ confirm: DELETION_PHRASE }),
  });
}

/** What the API received per band; read on demand, never polled. */
export const syncStatus = (token: string | undefined) =>
  get(syncStatusSchema, '/v1/sync/status', token);
