
export const authContext = (s) => ({ token: s.token, isDev: s.isDev });

export function extractAuthMetadata(socket) {
  const { handshake } = socket;
  const { auth = {}, headers = {}, query = {} } = handshake;

  const origin = headers.origin || "";
  const host = headers.host || "";
  const referer = headers.referer || "";

  const token =
    auth.token ||
    (headers.authorization
      ? headers.authorization.replace(/^Bearer\s+/i, "")
      : "") ||
    query.token;

  // "localhost" deliberately excluded from devIndicators: it fires
  // whenever the frontend is run locally, even against a fully local
  // Laravel instance — which then flips Laravel's UseDevDatabase
  // middleware + PassportDatabaseServiceProvider onto the separate
  // dev_pgsql database, where a locally-issued token/user never exists,
  // causing a false "Unauthenticated" (confirmed by direct reproduction:
  // a real, valid, unexpired token 401s only when this header is sent).
  // edutz.galahub.tz (the real staging frontend) is unaffected by this.
  const devIndicators = ["edutz.galahub.tz"];
  const isDev =
    query.mode === "development" ||
    devIndicators.some(
      (devStr) => origin.includes(devStr) || referer.includes(devStr)
    );

  return { token, origin, host, referer, isDev };
}
