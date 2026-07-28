import { isAuthorized } from "../../../lib/access";
import { database } from "../../../lib/runtime";

const profileIds = new Set(["jinsu", "hyeonju", "jinbeom", "eunhye"]);
const categories = new Set(["식비", "카페", "생필품", "교통", "아이", "여가", "의료", "기타"]);

async function ensureTable() {
  const db = database();
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id TEXT NOT NULL,
      expense_date TEXT NOT NULL,
      amount INTEGER NOT NULL,
      merchant TEXT NOT NULL,
      category TEXT NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses(expense_date)").run();
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const rows = await database().prepare("SELECT * FROM expenses ORDER BY expense_date DESC,id DESC LIMIT 1000").all();
  return Response.json({ expenses: rows.results });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const p = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const profileId = String(p.profileId ?? "");
  const date = String(p.date ?? "");
  const amount = Math.round(Number(p.amount));
  const merchant = String(p.merchant ?? "").trim().slice(0, 100);
  const category = String(p.category ?? "");
  const memo = String(p.memo ?? "").trim().slice(0, 300);
  const source = p.source === "ocr" ? "ocr" : "manual";
  if (!profileIds.has(profileId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || amount <= 0 || !merchant || !categories.has(category)) {
    return Response.json({ error: "지출 내용을 다시 확인해 주세요." }, { status: 400 });
  }
  await database().prepare(
    "INSERT INTO expenses(profile_id,expense_date,amount,merchant,category,memo,source) VALUES(?,?,?,?,?,?,?)"
  ).bind(profileId, date, amount, merchant, category, memo, source).run();
  return GET(request);
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  await ensureTable();
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: "삭제할 지출을 확인해 주세요." }, { status: 400 });
  await database().prepare("DELETE FROM expenses WHERE id=?").bind(id).run();
  return GET(request);
}
