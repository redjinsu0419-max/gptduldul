import { isAuthorized } from "../../../lib/access";
import { bucket, database } from "../../../lib/runtime";

function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return fail("입장 코드가 필요해요.", 401);
  const meetingId = Number(new URL(request.url).searchParams.get("meetingId"));
  if (!Number.isInteger(meetingId)) return fail("약속을 선택해 주세요.");
  const rows = await database().prepare(
    "SELECT id,meeting_id,uploader_id,filename,content_type,captured_at,created_at FROM photos_v2 WHERE meeting_id=? ORDER BY captured_at ASC"
  ).bind(meetingId).all();
  return Response.json({ photos: rows.results });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return fail("입장 코드가 필요해요.", 401);
  const form = await request.formData();
  const meetingId = Number(form.get("meetingId"));
  const uploaderId = String(form.get("uploaderId") ?? "");
  const file = form.get("photo");
  if (!Number.isInteger(meetingId) || !["jinsu","hyeonju","jinbeom","eunhye"].includes(uploaderId) || !(file instanceof File)) {
    return fail("사진 정보를 확인해 주세요.");
  }
  if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) return fail("12MB 이하 이미지 파일만 올릴 수 있어요.");
  const id = crypto.randomUUID();
  const key = `meetings/${meetingId}/${id}`;
  const capturedAt = String(form.get("capturedAt") || new Date(file.lastModified || Date.now()).toISOString());
  await bucket().put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  await database().prepare(
    "INSERT INTO photos_v2 (id,meeting_id,uploader_id,object_key,filename,content_type,captured_at) VALUES (?,?,?,?,?,?,?)"
  ).bind(id, meetingId, uploaderId, key, file.name.slice(0, 160), file.type, capturedAt).run();
  return Response.json({ id }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request)) return fail("입장 코드가 필요해요.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const row = await database().prepare("SELECT object_key FROM photos_v2 WHERE id=?").bind(id).first<{ object_key: string }>();
  if (!row) return fail("사진을 찾을 수 없어요.", 404);
  await bucket().delete(row.object_key);
  await database().prepare("DELETE FROM photos_v2 WHERE id=?").bind(id).run();
  return Response.json({ ok: true });
}
