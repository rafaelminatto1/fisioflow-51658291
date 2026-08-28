SELECT count(*) AS procedures FROM procedure_catalog;
SELECT count(*) AS exercises FROM exercise_catalog;
SELECT relname, pg_get_userbyid(relowner) AS dono FROM pg_class WHERE relname LIKE '%catalog' ORDER BY relname;
