import {
  accessCookie,
  inviteCodeMatches,
  isAccessConfigured,
  isAuthorized,
} from "../../../lib/access";

export async function GET(request: Request) {
  return Response.json({
    ok: isAuthorized(request),
    protected: isAccessConfigured(),
  });
}

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => ({}))) as {
    code?: string;
  };
  const code = payload.code?.trim() ?? "";

  if (!inviteCodeMatches(code)) {
    return Response.json(
      { error: "입장 코드가 맞지 않아요." },
      { status: 401 },
    );
  }

  const headers = new Headers();
  const cookie = accessCookie();
  if (cookie) headers.set("set-cookie", cookie);

  return Response.json({ ok: true }, { headers });
}
