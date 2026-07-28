CREATE TABLE `game_invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`from_profile_id` text NOT NULL,
	`to_profile_id` text NOT NULL,
	`game_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`host_id` text NOT NULL,
	`players_json` text NOT NULL,
	`ready_json` text NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`stake` integer NOT NULL,
	`result_json` text DEFAULT '[]' NOT NULL,
	`actions_json` text DEFAULT '{}' NOT NULL,
	`settled` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE `user_presence` ADD `visit_count` integer DEFAULT 0 NOT NULL;