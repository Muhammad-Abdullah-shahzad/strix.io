CREATE TABLE `publishes` (
	`id` text PRIMARY KEY NOT NULL,
	`video_id` text NOT NULL,
	`user_id` text NOT NULL,
	`connection_id` text,
	`channel_title` text NOT NULL,
	`provider` text DEFAULT 'google' NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`privacy` text NOT NULL,
	`publish_at` text,
	`request_json` text NOT NULL,
	`session_uri_enc` text,
	`bytes_sent` integer DEFAULT 0 NOT NULL,
	`bytes_total` integer DEFAULT 0 NOT NULL,
	`youtube_video_id` text,
	`error` text,
	`error_code` text,
	`thumbnail_error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`video_id`) REFERENCES `videos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`connection_id`) REFERENCES `youtube_connections`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `publishes_video_idx` ON `publishes` (`video_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `publishes_user_idx` ON `publishes` (`user_id`);--> statement-breakpoint
CREATE INDEX `publishes_status_idx` ON `publishes` (`status`);--> statement-breakpoint
CREATE TABLE `youtube_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text DEFAULT 'google' NOT NULL,
	`channel_id` text NOT NULL,
	`title` text NOT NULL,
	`thumbnail_url` text,
	`refresh_token_enc` text NOT NULL,
	`scopes` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`connected_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`last_used_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `youtube_connections_user_channel_uq` ON `youtube_connections` (`user_id`,`channel_id`);--> statement-breakpoint
CREATE TABLE `youtube_oauth_states` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`code_verifier_enc` text NOT NULL,
	`return_to` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `youtube_oauth_states_user_idx` ON `youtube_oauth_states` (`user_id`);