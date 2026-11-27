CREATE TABLE `entitlements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`userId` int NOT NULL,
	`buildId` int NOT NULL,
	`buildHash` varchar(64) NOT NULL,
	`kind` enum('download','care') NOT NULL,
	`status` enum('active','revoked') NOT NULL DEFAULT 'active',
	`stripeSessionId` varchar(255) NOT NULL,
	`stripePaymentIntentId` varchar(255),
	`stripeSubscriptionId` varchar(255),
	`stripeCustomerId` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `entitlements_id` PRIMARY KEY(`id`),
	CONSTRAINT `entitlements_session_uq` UNIQUE(`stripeSessionId`)
);
--> statement-breakpoint
CREATE TABLE `site_builds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`buildHash` varchar(64) NOT NULL,
	`modelVersion` int NOT NULL,
	`artifact` longtext NOT NULL,
	`status` enum('draft','ready') NOT NULL DEFAULT 'draft',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `site_builds_id` PRIMARY KEY(`id`),
	CONSTRAINT `site_builds_project_hash_uq` UNIQUE(`projectId`,`buildHash`)
);
--> statement-breakpoint
CREATE TABLE `stripe_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventId` varchar(255) NOT NULL,
	`type` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stripe_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `stripe_events_event_uq` UNIQUE(`eventId`)
);
--> statement-breakpoint
CREATE INDEX `entitlements_project_user_idx` ON `entitlements` (`projectId`,`userId`);--> statement-breakpoint
CREATE INDEX `entitlements_pi_idx` ON `entitlements` (`stripePaymentIntentId`);--> statement-breakpoint
CREATE INDEX `entitlements_sub_idx` ON `entitlements` (`stripeSubscriptionId`);