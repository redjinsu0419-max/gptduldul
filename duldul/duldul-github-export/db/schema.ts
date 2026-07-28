import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  family: text("family").notNull(),
  initial: text("initial").notNull(),
  tone: text("tone").notNull(),
  status: text("status").notNull().default("상태 없음"),
  statusIcon: text("status_icon").notNull().default("home"),
  statusExpiresAt: text("status_expires_at"),
  sortOrder: integer("sort_order").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const plans = sqliteTable(
  "plans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    dateLabel: text("date_label").notNull(),
    time: text("time").notNull(),
    place: text("place").notNull(),
    withKids: integer("with_kids", { mode: "boolean" }).notNull().default(true),
    creatorId: text("creator_id")
      .notNull()
      .references(() => profiles.id),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("plans_created_at_idx").on(table.createdAt)],
);

export const planResponses = sqliteTable(
  "plan_responses",
  {
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id),
    response: text("response").notNull().default("going"),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.planId, table.profileId] }),
    index("plan_responses_plan_idx").on(table.planId),
  ],
);

export const chatMessages = sqliteTable(
  "chat_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: text("profile_id").notNull(),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("chat_messages_created_at_idx").on(table.createdAt)],
);

export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: text("profile_id").notNull(),
    expenseDate: text("expense_date").notNull(),
    amount: integer("amount").notNull(),
    merchant: text("merchant").notNull(),
    category: text("category").notNull(),
    memo: text("memo").notNull().default(""),
    source: text("source").notNull().default("manual"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("expenses_date_idx").on(table.expenseDate)],
);

export const pointBalances = sqliteTable("point_balances", {
  profileId: text("profile_id").primaryKey(),
  balance: integer("balance").notNull().default(0),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const pointTransactions = sqliteTable(
  "point_transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fromProfileId: text("from_profile_id"),
    toProfileId: text("to_profile_id"),
    amount: integer("amount").notNull(),
    kind: text("kind").notNull(),
    memo: text("memo").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("point_transactions_created_idx").on(table.createdAt)],
);

export const userPresence = sqliteTable("user_presence", {
  profileId: text("profile_id").primaryKey(),
  connectedAt: text("connected_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  lastSeenAt: text("last_seen_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  disconnectedAt: text("disconnected_at"),
  deviceId: text("device_id").notNull().default(""),
  visitCount: integer("visit_count").notNull().default(0),
});

export const gameRooms = sqliteTable("game_rooms", {
  id:text("id").primaryKey(),gameId:text("game_id").notNull(),hostId:text("host_id").notNull(),
  playersJson:text("players_json").notNull(),readyJson:text("ready_json").notNull(),
  status:text("status").notNull().default("waiting"),stake:integer("stake").notNull(),
  resultJson:text("result_json").notNull().default("[]"),actionsJson:text("actions_json").notNull().default("{}"),
  settled:integer("settled").notNull().default(0),createdAt:text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt:text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const gameInvites = sqliteTable("game_invites", {
  id:integer("id").primaryKey({autoIncrement:true}),roomId:text("room_id").notNull(),
  fromProfileId:text("from_profile_id").notNull(),toProfileId:text("to_profile_id").notNull(),
  gameId:text("game_id").notNull(),status:text("status").notNull().default("pending"),
  createdAt:text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
