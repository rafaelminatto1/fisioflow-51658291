SELECT pg_get_userbyid(relowner) AS dono,
       has_table_privilege('app_rls','public.procedure_catalog','SELECT') AS le,
       has_table_privilege('app_rls','public.procedure_catalog','INSERT') AS escreve,
       has_table_privilege('app_rls','public.exercise_catalog','SELECT') AS le_ex,
       has_table_privilege('app_rls','public.exercise_catalog','INSERT') AS escreve_ex
FROM pg_class WHERE relname IN ('procedure_catalog','exercise_catalog');
