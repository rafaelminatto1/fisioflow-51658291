-- 0228: remove o modal do ZenFisio colado no fim de evolucoes importadas.
--
-- O extrator capturou o chrome da pagina junto com a nota clinica. O texto de
-- 259 sessoes termina com ~187 caracteres de interface:
--
--   "Envelopes / Fechar / Criar novo envelope / Criar envelope para assinatura
--    / Selecione as informacoes que deseja incluir no PDF: / CPF/CNPJ da
--    clinica / Endereco da clinica / Fechar / Criar envelope"
--
-- Isso e ruido dentro de registro clinico que o profissional assina.
--
-- O corte e inequivoco: nos 259 registros a ancora "Envelopes" aparece UMA
-- unica vez e o texto SEMPRE termina em "Criar envelope", entao a cauda vai da
-- ancora ate o fim. As condicoes do WHERE reafirmam isso linha a linha — se
-- algum registro fugir do padrao, ele simplesmente nao e tocado.
--
-- Guarda o texto original em `sessions_ui_trailer_cleanup_0228`: registro
-- clinico nao se reescreve sem volta (ver .down.sql).

CREATE TABLE IF NOT EXISTS sessions_ui_trailer_cleanup_0228 (
  session_id uuid PRIMARY KEY,
  observacao_original text NOT NULL,
  chars_removidos int NOT NULL,
  cleaned_at timestamptz NOT NULL DEFAULT now()
);

WITH alvo AS (
  SELECT id,
         observacao,
         position('Envelopes' in observacao) AS p
    FROM sessions
   WHERE observacao ILIKE '%Criar envelope%'
     -- a cauda tem que estar no FIM, nao no meio da nota
     AND rtrim(observacao) ILIKE '%Criar envelope'
     -- ancora unica: com duas ocorrencias o ponto de corte seria ambiguo
     AND (length(observacao) - length(replace(observacao, 'Envelopes', ''))) / 9 = 1
     AND position('Envelopes' in observacao) > 1
     -- nunca esvaziar uma evolucao
     AND trim(substring(observacao from 1 for position('Envelopes' in observacao) - 1)) <> ''
),
novo AS (
  SELECT id,
         observacao AS original,
         -- tira tambem o rastro de tabs/quebras que sobra antes da ancora
         regexp_replace(substring(observacao from 1 for p - 1), '\s+$', '') AS limpo
    FROM alvo
),
upd AS (
  UPDATE sessions s
     SET observacao = n.limpo,
         updated_at = now()
    FROM novo n
   WHERE s.id = n.id
  RETURNING s.id, n.original, length(n.original) - length(n.limpo) AS removidos
)
INSERT INTO sessions_ui_trailer_cleanup_0228 (session_id, observacao_original, chars_removidos)
SELECT id, original, removidos FROM upd
ON CONFLICT (session_id) DO NOTHING;
