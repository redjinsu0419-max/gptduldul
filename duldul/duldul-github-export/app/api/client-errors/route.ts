export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  console.error("DULDUL_CLIENT_ERROR", {
    label: String(body.label ?? "").slice(0, 80),
    message: String(body.message ?? "").slice(0, 500),
    stack: String(body.stack ?? "").slice(0, 1500),
    userAgent: request.headers.get("user-agent") ?? "",
  });
  return Response.json({ ok: true });
}
