CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`context` text,
	`color` varchar(7) DEFAULT '#007AFF',
	`isArchived` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recordings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`projectId` int,
	`audioUrl` varchar(512) NOT NULL,
	`audioKey` varchar(255) NOT NULL,
	`duration` int,
	`transcription` text,
	`structuredNotes` text,
	`status` enum('uploading','transcribing','processing','completed','failed') NOT NULL DEFAULT 'uploading',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `recordings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskId` int NOT NULL,
	`userId` int NOT NULL,
	`reminderType` enum('3_days','1_day','12_hours') NOT NULL,
	`scheduledAt` bigint NOT NULL,
	`isSent` boolean NOT NULL DEFAULT false,
	`sentAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reminders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `taskCandidates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`recordingId` int NOT NULL,
	`suggestedProjectId` int,
	`title` varchar(500) NOT NULL,
	`description` text,
	`suggestedDueDate` bigint,
	`suggestedPriority` enum('low','medium','high') DEFAULT 'medium',
	`aiConfidence` int,
	`isApproved` boolean,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `taskCandidates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`projectId` int,
	`recordingId` int,
	`title` varchar(500) NOT NULL,
	`description` text,
	`status` enum('pending','approved','rejected','completed') NOT NULL DEFAULT 'pending',
	`priority` enum('low','medium','high') NOT NULL DEFAULT 'medium',
	`dueDate` bigint,
	`completedAt` bigint,
	`aiGenerated` boolean NOT NULL DEFAULT false,
	`aiConfidence` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tasks_id` PRIMARY KEY(`id`)
);
