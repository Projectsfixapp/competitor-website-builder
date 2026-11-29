CREATE TABLE `benchmarks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`buildHash` varchar(64) NOT NULL,
	`result` longtext NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `benchmarks_id` PRIMARY KEY(`id`),
	CONSTRAINT `benchmarks_project_uq` UNIQUE(`projectId`)
);
