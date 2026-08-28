SELECT current_database(), current_user, (SELECT setting FROM pg_settings WHERE name='app.org_id');
SELECT count(*) AS procedures FROM procedure_catalog;
SELECT count(*) AS exercises FROM exercise_catalog;
