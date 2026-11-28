CREATE TABLE `usage_counters` (
	`name` varchar(64) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `usage_counters_name` PRIMARY KEY(`name`)
);
