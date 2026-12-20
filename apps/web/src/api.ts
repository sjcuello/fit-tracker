import {
  apiErrorSchema,
  deviceSchema,
  devSessionSchema,
  meSchema,
  timeseriesSchema,
  type DevUser,
  type Metric,
  type TimeseriesQuery,
} from '@fit-tracker/contracts';

import type { Point } from './day.ts';

/** What the person can do about it: log in again, start the API, or report the request id. */
export class ApiFailure extends Error {
  public readonly kind: 'unauthenticated' | 'unreachable' | 'rejected';
  public constructor(kind: ApiFailure['kind'], message: string) {
    super(message);
    this.kind = kind;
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
    body = await response.json();
  } catch (error) {
    if (init.signal?.aborted) throw error;
    // No connection, or the answer of the proxy when the API is down.
    throw new ApiFailure('unreachable', 'La API no responde.');
  }
  if (response.ok) return schema.parse(body);
  if (response.status === 401)
    throw new ApiFailure('unauthenticated', 'La sesión no es válida.');
  const id = apiErrorSchema.safeParse(body).data?.requestId;
  throw new ApiFailure(
    'rejected',
    `La API respondió ${response.status}${id ? ` (pedido ${id})` : ''}.`,
  );
}

const get = <T>(
  schema: { parse(value: unknown): T },
  path: string,
  token: string,
  signal?: AbortSignal,
) =>
  call(schema, path, { headers: { authorization: `Bearer ${token}` }, signal });

export async function login(user: DevUser) {
  const { accessToken: token } = await call(
    devSessionSchema,
    '/v1/auth/dev/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ user }),
    },
  );
  const [me, devices] = await Promise.all([
    get(meSchema, '/v1/me', token),
    get(deviceSchema.array(), '/v1/devices', token),
  ]);
  return { token, me, devices };
}
export type Session = Awaited<ReturnType<typeof login>>;

/** All the pages of one metric in [from, to). */
export async function timeseries(
  token: string,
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
