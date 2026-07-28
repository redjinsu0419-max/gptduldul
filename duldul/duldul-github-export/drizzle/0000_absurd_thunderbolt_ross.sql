CREATE TABLE `plan_responses` (
	`plan_id` integer NOT NULL,
	`profile_id` text NOT NULL,
	`response` text DEFAULT 'going' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`plan_id`, `profile_id`),
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `plan_responses_plan_idx` ON `plan_responses` (`plan_id`);--> statement-breakpoint
CREATE TABLE `plans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`date_label` text NOT NULL,
	`time` text NOT NULL,
	`place` text NOT NULL,
	`with_kids` integer DEFAULT true NOT NULL,
	`creator_id` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`creator_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `plans_created_at_idx` ON `plans` (`created_at`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`family` text NOT NULL,
	`initial` text NOT NULL,
	`tone` text NOT NULL,
	`status` text DEFAULT '상태 없음' NOT NULL,
	`status_icon` text DEFAULT 'home' NOT NULL,
	`status_expires_at` text,
	`sort_order` integer NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
