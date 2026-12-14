CREATE TABLE `calendar_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`publish_at` text NOT NULL,
	`post_time` text,
	`topic` text NOT NULL,
	`product_url` text,
	`style` text,
	`format` text,
	`status` text DEFAULT 'planned' NOT NULL,
	`video_id` text,
	`publish_id` text,
	`error_code` text,
	`error` text,
	`make_attempts` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`video_id`) REFERENCES `videos`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`publish_id`) REFERENCES `publishes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `calendar_entries_user_date_idx` ON `calendar_entries` (`user_id`,`date`);--> statement-breakpoint
CREATE INDEX `calendar_entries_status_idx` ON `calendar_entries` (`status`);--> statement-breakpoint
CREATE TABLE `calendar_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`timezone` text NOT NULL,
	`post_time` text DEFAULT '18:00' NOT NULL,
	`channel_profile_id` text,
	`style` text NOT NULL,
	`format` text DEFAULT 'short' NOT NULL,
	`connection_id` text,
	`made_for_kids` integer NOT NULL,
	`auto_make` integer DEFAULT false NOT NULL,
	`auto_post` integer DEFAULT false NOT NULL,
	`make_ahead_days` integer DEFAULT 2 NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`channel_profile_id`) REFERENCES `channel_profiles`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`connection_id`) REFERENCES `youtube_connections`(`id`) ON UPDATE no action ON DELETE set null
);
