import { and, asc, desc, eq, lt } from "drizzle-orm";
import { getDb } from "../../../db";
import { planResponses, plans, profiles } from "../../../db/schema";
import { isAuthorized } from "../../../lib/access";

const defaultProfiles = [
  {
    id: "jinsu",
    name: "진수",
    family: "진수·현주네",
    initial: "홍",
    tone: "apricot",
    status: "저녁 가능",
    statusIcon: "sun",
    sortOrder: 1,
  },
  {
    id: "hyeonju",
    name: "현주",
    family: "진수·현주네",
    initial: "현",
    tone: "violet",
    status: "아이들과 집",
    statusIcon: "home",
    sortOrder: 2,
  },
  {
    id: "jinbeom",
    name: "진범",
    family: "진범·은혜네",
    initial: "진",
    tone: "coral",
    status: "드라이브 좋아요",
    statusIcon: "car",
    sortOrder: 3,
  },
  {
    id: "eunhye",
    name: "은혜",
    family: "진범·은혜네",
    initial: "은",
    tone: "sky",
    status: "커피 가능",
    statusIcon: "coffee",
    sortOrder: 4,
  },
] as const;

const allowedStatuses = new Set([
  "상태 없음",
  "지금 가능",
  "식사 가능",
  "저녁 가능",
  "아이들과 집",
  "외출 중",
  "육아 중",
  "커피 가능",
  "드라이브 가능",
  "드라이브 좋아요",
  "오늘은 어려워요",
]);

const allowedProfileIds: Set<string> = new Set(
  defaultProfiles.map((profile) => profile.id),
);
const allowedPlanTypes = new Set(["식사", "커피", "드라이브", "약속"]);

async function ensureInitialData() {
  const db = getDb();
  await db.insert(profiles).values([...defaultProfiles]).onConflictDoNothing();

  const [existingPlan] = await db
    .select({ id: plans.id })
    .from(plans)
    .limit(1);

  if (!existingPlan) {
    await db.insert(plans).values({
      type: "드라이브",
      title: "일요일 저녁 드라이브",
      dateLabel: "이번 주 일요일",
      time: "오후 6:30",
      place: "우리 동네에서 출발",
      withKids: true,
      creatorId: "jinsu",
    });
  }
}

async function clearExpiredStatuses() {
  const db = getDb();
  const now = new Date().toISOString();
  await db
    .update(profiles)
    .set({
      status: "상태 없음",
      statusIcon: "home",
      statusExpiresAt: null,
      updatedAt: now,
    })
    .where(lt(profiles.statusExpiresAt, now));
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  }

  try {
    await ensureInitialData();
    await clearExpiredStatuses();

    const db = getDb();
    const people = await db
      .select()
      .from(profiles)
      .orderBy(asc(profiles.sortOrder));
    const [latestPlan] = await db
      .select()
      .from(plans)
      .orderBy(desc(plans.id))
      .limit(1);
    const responses = latestPlan
      ? await db
          .select()
          .from(planResponses)
          .where(eq(planResponses.planId, latestPlan.id))
      : [];

    return Response.json({
      people,
      plan: latestPlan ?? null,
      responses,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "공유 정보를 불러오지 못했어요.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "입장 코드가 필요해요." }, { status: 401 });
  }

  try {
    await ensureInitialData();
    const payload = (await request.json()) as Record<string, unknown>;
    const action = String(payload.action ?? "");
    const db = getDb();

    if (action === "status") {
      const profileId = String(payload.profileId ?? "");
      const status = String(payload.status ?? "");
      const statusIcon = String(payload.statusIcon ?? "home");

      if (!allowedProfileIds.has(profileId) || !allowedStatuses.has(status)) {
        return Response.json({ error: "올바르지 않은 상태예요." }, { status: 400 });
      }

      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
      await db
        .update(profiles)
        .set({
          status,
          statusIcon,
          statusExpiresAt: expiresAt,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(profiles.id, profileId));

      return Response.json({ ok: true, expiresAt });
    }

    if (action === "plan") {
      const type = String(payload.type ?? "");
      const creatorId = String(payload.creatorId ?? "");
      const time = String(payload.time ?? "").trim().slice(0, 30);
      const place = String(payload.place ?? "").trim().slice(0, 100);
      const withKids = Boolean(payload.withKids);

      if (
        !allowedPlanTypes.has(type) ||
        !allowedProfileIds.has(creatorId) ||
        !time
      ) {
        return Response.json({ error: "약속 정보를 확인해 주세요." }, { status: 400 });
      }

      const [createdPlan] = await db
        .insert(plans)
        .values({
          type,
          title: `오늘 ${type}`,
          dateLabel: "오늘",
          time,
          place: place || "장소는 같이 정해요",
          withKids,
          creatorId,
        })
        .returning();

      await db.insert(planResponses).values({
        planId: createdPlan.id,
        profileId: creatorId,
        response: "going",
      });

      return Response.json({ plan: createdPlan }, { status: 201 });
    }

    if (action === "response") {
      const planId = Number(payload.planId);
      const profileId = String(payload.profileId ?? "");
      const response = payload.response === "going" ? "going" : "not_going";

      if (
        !Number.isInteger(planId) ||
        !allowedProfileIds.has(profileId)
      ) {
        return Response.json({ error: "참석 정보를 확인해 주세요." }, { status: 400 });
      }

      if (response === "not_going") {
        await db
          .delete(planResponses)
          .where(
            and(
              eq(planResponses.planId, planId),
              eq(planResponses.profileId, profileId),
            ),
          );
      } else {
        await db
          .insert(planResponses)
          .values({ planId, profileId, response })
          .onConflictDoUpdate({
            target: [planResponses.planId, planResponses.profileId],
            set: {
              response,
              updatedAt: new Date().toISOString(),
            },
          });
      }

      return Response.json({ ok: true });
    }

    return Response.json({ error: "지원하지 않는 요청이에요." }, { status: 400 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "요청을 저장하지 못했어요.";
    return Response.json({ error: message }, { status: 500 });
  }
}
