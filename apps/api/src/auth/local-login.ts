import type { Config } from '../config.ts';
import { UnauthenticatedError } from '../libs/errors.ts';
import type { ApiRequest } from '../libs/http.ts';

const LOOPBACK = /^(127\.0\.0\.1|localhost)$/;

/** Without HTTPS a login is only safe while nobody else can reach the API. */
export const localLoginEnabled = (config: Config): boolean =>
  config.AUTH_MODE === 'dev' &&
  (LOOPBACK.test(config.HOST) || config.PUBLISHED_ON_LOOPBACK);

const hostOf = (request: ApiRequest) =>
  request.headers.host?.replace(/:\d+$/, '') ?? '';

/** Headers a proxy on this machine adds, such as `tailscale serve`: loopback, but not local. */
const relayed = (request: ApiRequest) =>
  Object.keys(request.headers).some(
    h => h === 'forwarded' || h.startsWith('x-forwarded-') || h.startsWith('tailscale-'),
  );

/**
 * The login without password: only from this machine. A web page can point its own domain to
 * 127.0.0.1 (DNS rebinding): its name gives it away.
 */
export function requireLocalRequest(request: ApiRequest): void {
  if (!LOOPBACK.test(hostOf(request)) || relayed(request))
    throw new UnauthenticatedError();
}

/** Reached by its public name, which only HTTPS serves (ADR 0011). */
export const viaPublicHost = (request: ApiRequest, config: Config): boolean =>
  config.PUBLIC_HOST !== '' && hostOf(request) === config.PUBLIC_HOST;

/**
 * A page of a configured public origin. A proxy such as CloudFront changes the `Host`, but not
 * the `Origin` the browser sets, so this trusts no `X-Forwarded-*` header.
 */
export const fromPublicOrigin = (request: ApiRequest, config: Config): boolean =>
  config.PUBLIC_ORIGIN.includes(request.headers.origin ?? '');

/** Both public names are HTTPS only: the cookie can be `Secure`. */
export const viaHttps = (request: ApiRequest, config: Config): boolean =>
  viaPublicHost(request, config) || fromPublicOrigin(request, config);

/**
 * The login with password: from this machine, by the public name or from the public origin. In
 * `password` mode the API is meant to be reached by any name, so a client without `Origin` (the
 * phone) passes too: DNS rebinding needs a page, and a page always sends `Origin` with a POST.
 */
export function requireKnownHost(request: ApiRequest, config: Config): void {
  if (
    !LOOPBACK.test(hostOf(request)) &&
    !viaHttps(request, config) &&
    !(config.AUTH_MODE === 'password' && request.headers.origin === undefined)
  )
    throw new UnauthenticatedError();
}

/**
 * Cookies are shared by every port of a host, and SameSite does not look at the port either: only
 * the Origin tells our page from another local one. Either the same as the `Host`, or listed.
 */
export function requireSameOrigin(request: ApiRequest, config: Config): void {
  if (fromPublicOrigin(request, config)) return;
  const { origin, host } = request.headers;
  if (
    !origin ||
    !host ||
    !URL.canParse(origin) ||
    new URL(origin).host !== host
  )
    throw new UnauthenticatedError();
}
