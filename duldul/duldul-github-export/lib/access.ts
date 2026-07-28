type DuldulRuntime = typeof globalThis & {
  __DULDUL_INVITE_CODE__?: string;
  __DULDUL_SESSION_TOKEN__?: string;
};

function runtime() {
  return globalThis as DuldulRuntime;
}

function cookieValue(request: Request, name: string) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export function isAccessConfigured() {
  const current = runtime();
  return Boolean(
    current.__DULDUL_INVITE_CODE__ && current.__DULDUL_SESSION_TOKEN__,
  );
}

export function inviteCodeMatches(code: string) {
  const current = runtime();
  if (!isAccessConfigured()) return true;
  return code === current.__DULDUL_INVITE_CODE__;
}

export function isAuthorized(request: Request) {
  const current = runtime();
  if (!isAccessConfigured()) return true;
  return (
    cookieValue(request, "duldul_session") ===
    current.__DULDUL_SESSION_TOKEN__
  );
}

export function accessCookie() {
  const token = runtime().__DULDUL_SESSION_TOKEN__;
  if (!token) return null;
  return [
    `duldul_session=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=2592000",
  ].join("; ");
}
