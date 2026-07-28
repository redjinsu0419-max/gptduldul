import { isAuthorized } from "../../../lib/access";
import { bucket, database } from "../../../lib/runtime";

const profiles = ["jinsu", "hyeonju", "jinbeom", "eunhye"];
const kinds = ["식사", "커피", "드라이브", "기타"];

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

async function listMeetings() {
  const db = database();
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS location_share_usage (profile_id TEXT NOT NULL, month_key TEXT NOT NULL, used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (profile_id, month_key))"
  ).run();
  await db.batch([
    db.prepare("DELETE FROM location_shares_v2"),
    db.prepare("DELETE FROM location_share_usage"),
    db.prepare("UPDATE meetings_v2 SET latitude=NULL, longitude=NULL WHERE latitude IS NOT NULL OR longitude IS NOT NULL"),
  ]);
  const meetings = await db
    .prepare("SELECT * FROM meetings_v2 ORDER BY event_date ASC, event_time ASC")
    .all();
  const attendance = await db
    .prepare("SELECT * FROM attendance_v2 ORDER BY meeting_id, profile_id")
    .all();
  return { meetings: meetings.results, attendance: attendance.results };
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return bad("입장 코드가 필요해요.", 401);
  try {
    return Response.json(await listMeetings());
  } catch (error) {
    return bad(error instanceof Error ? error.message : "약속을 불러오지 못했어요.", 500);
  }
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return bad("입장 코드가 필요해요.", 401);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "");
  const title = String(body.title ?? "").trim().slice(0, 80);
  const eventDate = String(body.eventDate ?? "");
  const eventTime = String(body.eventTime ?? "");
  const place = String(body.place ?? "").trim().slice(0, 160);
  const memo = String(body.memo ?? "").trim().slice(0, 500);
  const proposerId = String(body.proposerId ?? "");
  if (!kinds.includes(kind) || !title || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      !/^\d{2}:\d{2}$/.test(eventTime) || !place || !profiles.includes(proposerId)) {
    return bad("약속 정보를 다시 확인해 주세요.");
  }
  try {
    const db = database();
    const result = await db.prepare(
      `INSERT INTO meetings_v2
       (kind,title,event_date,event_time,place,memo,with_kids,proposer_id,latitude,longitude,updated_at)
       VALUES (?,?,?,?,?,?,?,?,NULL,NULL,CURRENT_TIMESTAMP)`
    ).bind(kind, title, eventDate, eventTime, place, memo, body.withKids ? 1 : 0, proposerId).run();
    const id = Number(result.meta.last_row_id);
    await db.batch(profiles.map((profile) =>
      db.prepare("INSERT INTO attendance_v2 (meeting_id,profile_id,response) VALUES (?,?,?)")
        .bind(id, profile, profile === proposerId ? "going" : "pending")
    ));
    return Response.json({ id, ...(await listMeetings()) }, { status: 201 });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "약속을 저장하지 못했어요.", 500);
  }
}

export async function PUT(request: Request) {
  if (!isAuthorized(request)) return bad("입장 코드가 필요해요.", 401);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "update");
  const id = Number(body.id);
  if (!Number.isInteger(id)) return bad("올바르지 않은 약속이에요.");
  try {
    const db = database();
    if (action === "respond") {
      const profileId = String(body.profileId ?? "");
      const response = String(body.response ?? "");
      if (!profiles.includes(profileId) || !["going", "pending", "declined"].includes(response)) {
        return bad("참석 응답을 확인해 주세요.");
      }
      await db.prepare(
        `INSERT INTO attendance_v2 (meeting_id,profile_id,response,updated_at)
         VALUES (?,?,?,CURRENT_TIMESTAMP)
         ON CONFLICT(meeting_id,profile_id) DO UPDATE SET response=excluded.response,updated_at=CURRENT_TIMESTAMP`
      ).bind(id, profileId, response).run();
      return Response.json(await listMeetings());
    }
    const kind = String(body.kind ?? "");
    const title = String(body.title ?? "").trim().slice(0, 80);
    const eventDate = String(body.eventDate ?? "");
    const eventTime = String(body.eventTime ?? "");
    const place = String(body.place ?? "").trim().slice(0, 160);
    if (!kinds.includes(kind) || !title || !eventDate || !eventTime || !place) return bad("수정 내용을 확인해 주세요.");
    await db.prepare(
      `UPDATE meetings_v2 SET kind=?,title=?,event_date=?,event_time=?,place=?,memo=?,with_kids=?,
       latitude=NULL,longitude=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?`
    ).bind(kind, title, eventDate, eventTime, place, String(body.memo ?? "").slice(0, 500),
      body.withKids ? 1 : 0, id).run();
    return Response.json(await listMeetings());
  } catch (error) {
    return bad(error instanceof Error ? error.message : "약속을 수정하지 못했어요.", 500);
  }
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request)) return bad("입장 코드가 필요해요.", 401);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return bad("올바르지 않은 약속이에요.");
  try {
    const db = database();
    const photos = await db.prepare("SELECT object_key FROM photos_v2 WHERE meeting_id=?").bind(id).all<{ object_key: string }>();
    await Promise.all(photos.results.map((photo) => bucket().delete(photo.object_key)));
    await db.prepare("DELETE FROM meetings_v2 WHERE id=?").bind(id).run();
    return Response.json(await listMeetings());
  } catch (error) {
    return bad(error instanceof Error ? error.message : "약속을 삭제하지 못했어요.", 500);
  }
}
