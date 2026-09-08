-- Reverte 0228: devolve o texto original a cada sessao limpa pela migration.
-- So restaura onde o texto atual ainda e o que a 0228 gravou (prefixo do
-- original) — se alguem editou a evolucao depois, a edicao e preservada.
UPDATE sessions s
   SET observacao = b.observacao_original,
       updated_at = now()
  FROM sessions_ui_trailer_cleanup_0228 b
 WHERE s.id = b.session_id
   AND b.observacao_original LIKE s.observacao || '%';

DROP TABLE IF EXISTS sessions_ui_trailer_cleanup_0228;
