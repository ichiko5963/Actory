CREATE TABLE `files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`projectId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`fileType` enum('folder','meeting_notes','document') NOT NULL DEFAULT 'meeting_notes',
	`parentFileId` int,
	`aiGenerated` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `meetingNotes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`fileId` int NOT NULL,
	`projectId` int NOT NULL,
	`recordingId` int,
	`title` varchar(500) NOT NULL,
	`summary` text,
	`keyPoints` text,
	`decisions` text,
	`actionItems` text,
	`participants` text,
	`rawTranscription` text,
	`meetingDate` bigint,
	`duration` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `meetingNotes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `recordings` ADD `fileId` int;--> statement-breakpoint
ALTER TABLE `taskCandidates` ADD `suggestedFileId` int;--> statement-breakpoint
ALTER TABLE `tasks` ADD `fileId` int;--> statement-breakpoint
ALTER TABLE `tasks` ADD `meetingNoteId` int;