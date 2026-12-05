#!/bin/sh
# Zaehlt Zeilen je Tabelle in DB cwb im Container cwb-db (exakt, COUNT(*)).
docker exec -i cwb-db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N cwb 2>/dev/null' <<'SQL'
SELECT '__drizzle_migrations', COUNT(*) FROM `__drizzle_migrations`
UNION ALL SELECT 'analysis_results', COUNT(*) FROM analysis_results
UNION ALL SELECT 'benchmarks', COUNT(*) FROM benchmarks
UNION ALL SELECT 'competitor_urls', COUNT(*) FROM competitor_urls
UNION ALL SELECT 'entitlements', COUNT(*) FROM entitlements
UNION ALL SELECT 'generated_websites', COUNT(*) FROM generated_websites
UNION ALL SELECT 'projects', COUNT(*) FROM projects
UNION ALL SELECT 'site_builds', COUNT(*) FROM site_builds
UNION ALL SELECT 'stripe_events', COUNT(*) FROM stripe_events
UNION ALL SELECT 'usage_counters', COUNT(*) FROM usage_counters
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'website_revisions', COUNT(*) FROM website_revisions;
SQL
