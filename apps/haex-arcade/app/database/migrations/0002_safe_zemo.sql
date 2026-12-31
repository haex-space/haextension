CREATE TABLE `b4401f13f65e576b8a30ff9fd83df82a8bb707e1994d40c99996fe88603cefca__haex-arcade__game_data` (
	`id` text PRIMARY KEY NOT NULL,
	`system` text NOT NULL,
	`game` text NOT NULL,
	`kind` text NOT NULL,
	`data` blob NOT NULL,
	`saved_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `b4401f13f65e576b8a30ff9fd83df82a8bb707e1994d40c99996fe88603cefca__haex-arcade__states` (
	`id` text PRIMARY KEY NOT NULL,
	`system` text NOT NULL,
	`game` text NOT NULL,
	`slot` integer NOT NULL,
	`data` blob NOT NULL,
	`picture` blob NOT NULL,
	`core_version` text NOT NULL,
	`saved_at` text NOT NULL
);
