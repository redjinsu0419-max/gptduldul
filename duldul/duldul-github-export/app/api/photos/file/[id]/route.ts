import { isAuthorized } from "../../../../../lib/access";
import { bucket, database } from "../../../../../lib/runtime";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  const { id } = await context.params;
  const row = await database().prepare("SELECT object_key,content_type FROM photos_v2 WHERE id=?")
    .bind(id).first<{ object_key: string; content_type: string }>();
  if (!row) return new Response("Not found", { status: 404 });
  const object = await bucket().get(row.object_key);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": row.content_type,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
