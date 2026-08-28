SELECT n.nspname AS schema, c.relname, pg_get_userbyid(c.relowner) AS dono
FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
WHERE c.relkind='r' AND c.relname LIKE '%catalog%'
ORDER BY n.nspname, c.relname;
SELECT count(*) AS total_tabelas_public FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE c.relkind='r' AND n.nspname='public';
