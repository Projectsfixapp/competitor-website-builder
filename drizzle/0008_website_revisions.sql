CREATE TABLE `website_revisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`htmlContent` longtext NOT NULL,
	`configJson` json,
	`replacedBy` enum('generated','manual_edit','chat_revision','restore') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `website_revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `website_revisions_project_idx` ON `website_revisions` (`projectId`);