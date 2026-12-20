import type { Config } from '../config.ts';
import { UnauthenticatedError } from '../libs/errors.ts';
import type { ApiRequest } from '../libs/http.ts';

const LOOPBACK = /^(127\.0\.0\.1|localhost)$/;

/** Without HTTPS a login is only safe while nobody else can reach the API. */
export const localLoginEnabled = (config: Config): boolean =>
  config.AUTH_MODE === 'dev' &&
  (LOOPBACK.test(config.HOST) || config.PUBLISHED_ON_LOOPBACK);

/** A web page can point its own domain to 127.0.0.1 (DNS rebinding): its name gives it away. */
export function requireLoopbackHost(request: ApiRequest): void {
  const host = request.headers.host?.replace(/:\d+$/, '') ?? '';
  if (!LOOPBACK.test(host)) throw new UnauthenticatedError();
}

/**
 * Cookies are shared by every port of a host, and SameSite does not look at the port either: only
 * the Origin tells our page from another local one.
 */
export function requireSameOrigin(request: ApiRequest): void {
  const { origin, host } = request.headers;
  if (
    !origin ||
    !host ||
    !URL.canParse(origin) ||
    new URL(origin).host !== host
  )
    throw new UnauthenticatedError();
}
