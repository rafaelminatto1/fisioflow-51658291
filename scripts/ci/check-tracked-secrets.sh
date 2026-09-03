#!/usr/bin/env bash
#
# Gate contra reincidencia do incidente de 2026-08-11.
# Ver docs/lgpd/incidente-2026-08-11-repo-publico.md
#
# POR QUE ESTE GATE EXISTE
# ------------------------
# Um dump de producao com dados de ~1.022 pacientes (1,5 MB, `pg_dump -Fc`) ficou
# versionado num repositorio publico por ~88 dias sem que nenhum controle o pegasse.
# O job `secret-scan` deste mesmo workflow roda TruffleHog com `--only-verified`, que
# so reporta credencial cujo formato ele reconhece E que ele consegue validar chamando
# o provedor. Isso, por construcao, NAO detecta:
#
#   - dump binario de banco (nao ha "credencial" a validar — o dado E o vazamento);
#   - chave privada PEM/DER (nao ha endpoint para validar uma chave solta);
#   - senha de banco de um servico ja desativado (a validacao falha => e descartada
#     justamente como falso-positivo).
#
# Ou seja: o scanner de segredo existente e cego para a classe inteira de arquivo que
# causou o incidente. Este gate cobre essa lacuna por um eixo diferente — tipo e
# tamanho de arquivo RASTREADO — em vez de tentar adivinhar conteudo.
#
# O gate olha o INDICE do git (`git ls-files`), nao o historico. Arquivo ja no
# historico continua la; expurgo e decisao separada do dono do repositorio.
#
# Uso:  bash scripts/ci/check-tracked-secrets.sh
# Saida: 0 = limpo (pode haver AVISOs nao-fatais), 1 = bloqueado.

set -uo pipefail

MAX_BYTES=1048576 # ~1 MB

# ---------------------------------------------------------------------------
# Extensoes que nunca devem estar rastreadas.
# ---------------------------------------------------------------------------
BLOCKED_EXT_RE='\.(dump|pgdump|key|pem|p12|pfx|jks|keystore)$'

# ---------------------------------------------------------------------------
# Allowlist de TAMANHO: arquivos grandes que sao legitimos.
# Match exato de caminho. Mantenha esta lista curta e justificada.
# ---------------------------------------------------------------------------
SIZE_ALLOWLIST=(
  "pnpm-lock.yaml"                                                  # lockfile do monorepo
  "apps/web/public/clinical-tests/papers/thessaly-meniscal-hta-2015.pdf" # paper clinico servido ao app
  "apps/web/public/clinical-tests/papers/y-balance-review-plisky-2021.pdf"
)

# ---------------------------------------------------------------------------
# DIVIDA PRE-EXISTENTE: arquivos que ja estavam rastreados antes deste gate e que
# NAO sao legitimos. Nao bloqueiam o CI (para nao travar PRs sem relacao), mas sao
# reportados em todo run ate serem removidos. Nao adicione nada aqui sem discutir.
# ---------------------------------------------------------------------------
KNOWN_DEBT=(
  "build.ipa"                                     # build iOS de 19 MB, artefato, nunca deveria estar no git
  "docs/reimbursement-patterns/RELATORIO DANIEL.pdf" # documento de paciente identificado (PII)
)

in_list() {
  local needle="$1"; shift
  local item
  for item in "$@"; do [ "$item" = "$needle" ] && return 0; done
  return 1
}

blocked_ext=()
blocked_size=()
debt_found=()

# Tudo aqui e builtin de shell de proposito. A versao anterior rodava `wc -c` e
# `grep` UMA VEZ POR ARQUIVO: com ~8 mil arquivos rastreados, sao 16 mil
# processos, e no Git Bash do Windows isso levava mais de 10 minutos -- tempo
# que inviabiliza rodar o gate num hook de pre-push. Agora leva ~6 segundos.
#
# `ls-tree -l HEAD` ja traz o tamanho do blob, entao nao e preciso ler arquivo
# nenhum; e HEAD e o alvo certo, porque o gate julga o que sera enviado.
while IFS=$'	' read -r meta f; do
  [ -n "$f" ] || continue
  # `set --` faz o word splitting no proprio shell, sem gerar processo.
  # shellcheck disable=SC2086
  set -- $meta
  size=${4:-}

  # --- tipo proibido ---
  case "${f,,}" in
    *.dump|*.pgdump|*.key|*.pem|*.p12|*.pfx|*.jks|*.keystore)
      blocked_ext+=("$f")
      continue
      ;;
  esac

  # --- tamanho ---
  case "$size" in ''|*[!0-9]*) continue ;; esac
  if [ "$size" -gt "$MAX_BYTES" ]; then
    if in_list "$f" "${SIZE_ALLOWLIST[@]}"; then
      continue
    elif in_list "$f" "${KNOWN_DEBT[@]}"; then
      debt_found+=("$f ($size bytes)")
    else
      blocked_size+=("$f ($size bytes)")
    fi
  fi
done < <(git ls-tree -r -l HEAD)

status=0

if [ ${#blocked_ext[@]} -gt 0 ]; then
  status=1
  echo "::error::Arquivo de tipo proibido esta RASTREADO no git"
  echo
  echo "Os arquivos abaixo casam com $BLOCKED_EXT_RE — dump de banco ou material de"
  echo "chave privada. Nenhum deles deve estar versionado:"
  printf '  - %s\n' "${blocked_ext[@]}"
  echo
  echo "Em 2026-08-11 um dump exatamente desta classe foi encontrado num repositorio"
  echo "publico apos ~88 dias de exposicao, com dado clinico de ~1.022 pacientes."
  echo "O job secret-scan (TruffleHog --only-verified) nao pegou e nao pegaria: ele so"
  echo "reporta credencial que consegue validar contra o provedor, entao dump binario e"
  echo "chave PEM passam batido. Este gate existe para cobrir esse ponto cego."
  echo
  echo "Como resolver:"
  echo "  1. git rm --cached <arquivo>     # tira do indice, mantem no disco"
  echo "  2. confirme que o .gitignore cobre o padrao (git check-ignore -v <arquivo>)"
  echo "  3. mova o arquivo para armazenamento cifrado fora do repositorio"
  echo "  4. se o arquivo ja foi enviado (push), trate como incidente:"
  echo "     docs/lgpd/incidente-2026-08-11-repo-publico.md"
  echo
fi

if [ ${#blocked_size[@]} -gt 0 ]; then
  status=1
  echo "::error::Arquivo rastreado acima de ~1 MB fora da allowlist"
  echo
  printf '  - %s\n' "${blocked_size[@]}"
  echo
  echo "Limite: $MAX_BYTES bytes. O tamanho e usado como proxy grosseiro para 'isto"
  echo "provavelmente e dado, nao codigo' — foi o unico sinal que teria denunciado o"
  echo "dump de 1,5 MB do incidente."
  echo
  echo "Como resolver:"
  echo "  - se for dado/artefato: git rm --cached e mova para fora do repositorio;"
  echo "  - se for legitimo e precisa ser versionado: adicione a SIZE_ALLOWLIST em"
  echo "    scripts/ci/check-tracked-secrets.sh, com um comentario justificando."
  echo
fi

if [ ${#debt_found[@]} -gt 0 ]; then
  echo "::warning::Divida pre-existente ainda rastreada (nao bloqueia o CI)"
  printf '  - %s\n' "${debt_found[@]}"
  echo "  Remover do indice e limpar de KNOWN_DEBT em scripts/ci/check-tracked-secrets.sh."
  echo
fi

if [ "$status" -eq 0 ] && [ ${#debt_found[@]} -eq 0 ]; then
  echo "OK — nenhum arquivo rastreado de tipo proibido ou acima de $MAX_BYTES bytes."
elif [ "$status" -eq 0 ]; then
  echo "OK — nenhuma violacao nova. Ha divida pre-existente listada acima."
fi

exit "$status"
