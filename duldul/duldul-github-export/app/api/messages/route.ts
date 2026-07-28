import { isAuthorized } from "../../../lib/access";
import { database } from "../../../lib/runtime";

const profileIds = new Set(["jinsu", "hyeonju", "jinbeom", "eunhye"]);

async function ensureTable() {
  const db = database();
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS chat_messages_created_at_idx ON chat_messages(created_at)").run();
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const rows = await database().prepare(
    "SELECT id,profile_id,body,created_at FROM chat_messages ORDER BY id DESC LIMIT 100"
  ).all();
  return Response.json({ messages: rows.results.reverse() });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const payload = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const profileId = String(payload.profileId ?? "");
  const body = String(payload.body ?? "").trim().slice(0, 300);
  if (!profileIds.has(profileId) || !body) return Response.json({ error: "메시지를 확인해 주세요." }, { status: 400 });
  await database().prepare("INSERT INTO chat_messages (profile_id,body) VALUES (?,?)").bind(profileId, body).run();
  return GET(request);
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id"));
  const profileId = url.searchParams.get("profileId") ?? "";
  if (!Number.isInteger(id) || !profileIds.has(profileId)) return Response.json({ error: "삭제할 메시지를 확인해 주세요." }, { status: 400 });
  await database().prepare("DELETE FROM chat_messages WHERE id=? AND profile_id=?").bind(id, profileId).run();
  return GET(request);
}
