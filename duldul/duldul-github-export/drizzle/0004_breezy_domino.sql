CREATE TABLE `user_presence` (
	`profile_id` text PRIMARY KEY NOT NULL,
	`connected_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`last_seen_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`disconnected_at` text,
	`device_id` text DEFAULT '' NOT NULL
);
