SELECT id, date, left(observacao, 40) AS obs_preview
FROM sessions
WHERE organization_id = '00000000-0000-0000-0000-000000000001'
  AND observacao IS NOT NULL
  AND observacao != ''
LIMIT 5;
