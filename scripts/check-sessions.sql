SELECT count(*) AS total_sessions FROM sessions;
SELECT count(*) AS com_observacao FROM sessions WHERE observacao IS NOT NULL AND observacao != '';
SELECT organization_id, count(*) FROM sessions WHERE observacao IS NOT NULL AND observacao != '' GROUP BY organization_id LIMIT 5;
SELECT organization_id, count(*) FROM sessions GROUP BY organization_id LIMIT 5;
