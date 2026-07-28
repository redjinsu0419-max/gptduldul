import { database } from "../../../lib/runtime";

async function removeLocationData() {
  const db = database();
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS location_share_usage (profile_id TEXT NOT NULL, month_key TEXT NOT NULL, used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (profile_id, month_key))"
  ).run();
  await db.batch([
    db.prepare("DELETE FROM location_shares_v2"),
    db.prepare("DELETE FROM location_share_usage"),
    db.prepare("UPDATE meetings_v2 SET latitude=NULL, longitude=NULL WHERE latitude IS NOT NULL OR longitude IS NOT NULL"),
  ]);
}

async function disabled() {
  await removeLocationData();
  return Response.json({ error: "둘둘은 위치정보 기능을 사용하지 않아요." }, { status: 410 });
}

export async function GET() { return disabled(); }
export async function POST() { return disabled(); }
export async function DELETE() { return disabled(); }
