-- 0180_remove_tabelas_de_backup.sql
--
-- Remove quatro tabelas de backup pontual criadas em 2026-07-30. Nenhuma tem
-- RLS, nenhuma e lida por codigo da aplicacao, e todas sobreviveram a janela de
-- rollback para a qual foram feitas.
--
--   zenfisio_artifact_cleanup_backup_20260730 (16 linhas)
--     patient_id, full_name, original_physical_exam. Nome de paciente e texto
--     de exame fisico — o unico dos quatro com conteudo clinico de fato. Era o
--     achado da auditoria de PHI exposta; a exposicao via Data API foi fechada
--     na 0179, e a copia em si sai aqui.
--
--   backup_appointments_therapist_20260730 (14.604 linhas)
--   backup_sessions_therapist_20260730 (11.346 linhas)
--     Guardam so (id, therapist_id_antigo, backup_em) — o estado anterior de
--     uma correcao de vinculo terapeuta/atendimento. Nao ha conteudo clinico,
--     mas tambem nao ha mais motivo para existirem: a correcao foi ha duas
--     semanas e nao houve reversao.
--
--   exercise_slug_backup (27 linhas)
--     (exercise_id, original_slug). Backup de uma renomeacao de slugs de
--     exercicio. Sem dado pessoal, sem uso.
--
-- Nao ha `.down.sql`: restaurar uma copia de dados apagada nao e coisa que um
-- script de migration consiga fazer, e fingir que consegue seria pior que
-- assumir que nao. O caminho de reversao real e o historico do Neon — a branch
-- `restauracao-antes-rls-20260812` (br-raspy-boat-acavadrx) foi criada antes
-- desta serie de migrations e contem as quatro tabelas intactas.

DROP TABLE IF EXISTS public.zenfisio_artifact_cleanup_backup_20260730;
DROP TABLE IF EXISTS public.backup_appointments_therapist_20260730;
DROP TABLE IF EXISTS public.backup_sessions_therapist_20260730;
DROP TABLE IF EXISTS public.exercise_slug_backup;

DO $$
DECLARE
  n int;
BEGIN
  SELECT count(*) INTO n
    FROM pg_class c JOIN pg_namespace ns ON ns.oid = c.relnamespace
   WHERE ns.nspname = 'public' AND c.relkind = 'r'
     AND c.relname IN ('zenfisio_artifact_cleanup_backup_20260730',
                       'backup_appointments_therapist_20260730',
                       'backup_sessions_therapist_20260730',
                       'exercise_slug_backup');
  IF n > 0 THEN
    RAISE EXCEPTION 'ainda restam % tabela(s) de backup', n;
  END IF;
  RAISE NOTICE 'quatro tabelas de backup removidas';
END
$$;
