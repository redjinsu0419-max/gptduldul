import { isAuthorized } from "../../../lib/access";
import { database } from "../../../lib/runtime";

const ids = ["jinsu","hyeonju","jinbeom","eunhye"];

export async function GET(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  const profileId = new URL(request.url).searchParams.get("profileId") ?? "";
  if (!ids.includes(profileId)) return Response.json({ error: "프로필을 선택해 주세요." }, { status: 400 });
  const row = await database().prepare("SELECT * FROM notification_settings_v2 WHERE profile_id=?").bind(profileId).first();
  return Response.json({ settings: row ?? {
    profile_id: profileId, new_meeting: 1, changed_meeting: 1, response_reminder: 1, day_before: 1, hour_before: 1,
  }});
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const profileId = String(body.profileId ?? "");
  if (!ids.includes(profileId)) return Response.json({ error: "프로필을 선택해 주세요." }, { status: 400 });
  await database().prepare(
    `INSERT INTO notification_settings_v2
     (profile_id,new_meeting,changed_meeting,response_reminder,day_before,hour_before,updated_at)
     VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(profile_id) DO UPDATE SET new_meeting=excluded.new_meeting,changed_meeting=excluded.changed_meeting,
     response_reminder=excluded.response_reminder,day_before=excluded.day_before,hour_before=excluded.hour_before,updated_at=CURRENT_TIMESTAMP`
  ).bind(profileId, body.newMeeting ? 1 : 0, body.changedMeeting ? 1 : 0, body.responseReminder ? 1 : 0,
    body.dayBefore ? 1 : 0, body.hourBefore ? 1 : 0).run();
  return Response.json({ ok: true });
}
