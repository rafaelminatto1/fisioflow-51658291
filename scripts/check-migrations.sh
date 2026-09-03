#!/usr/bin/env bash
# Valida convenção de nomenclatura e integridade das migrations manuais.
# Uso: ./scripts/check-migrations.sh
# Exit 0 = OK; Exit 1 = erro crítico (duplicatas, sem número, conflito).
#
# DESEMPENHO: uma única listagem, sem processo por arquivo.
#
# A versão anterior fazia cinco varreduras com `find` sobre o mesmo diretório e
# chamava `basename` uma vez por arquivo -- com ~340 arquivos são ~1.700
# processos, e no Git Bash do Windows isso levava mais de dois minutos. Tempo
# que impede o gate de rodar num hook de pre-push, que é onde ele precisa viver
# agora que o CI do GitHub não roda.
#
# Aqui o glob do bash lista uma vez (já ordenado), `${var##*/}` substitui o
# `basename`, e a existência do `.down.sql` sai de um índice montado nessa mesma
# passagem em vez de um `test -f` por migration.

set -euo pipefail
shopt -s nullglob

# Ordenação determinística do glob, independente do locale da máquina.
export LC_ALL=C

MIGRATIONS_DIR="${1:-apps/api/migrations}"
ERRORS=0
WARNINGS=0

echo "=== Migration Validator ==="
echo "Dir: $MIGRATIONS_DIR"
echo ""

# ── Listagem única ─────────────────────────────────────────────────────────
# `todos` guarda os nomes-base já sem diretório; `existe_arquivo` é o índice
# usado depois para achar o par .down.sql sem tocar no disco de novo.
declare -a todos=()
declare -A existe_arquivo=()
for caminho in "$MIGRATIONS_DIR"/*.sql; do
  base="${caminho##*/}"
  todos+=("$base")
  existe_arquivo["$base"]=1
done

# Nenhuma migration encontrada NAO e aprovacao: e sinal de que o validador
# olhou para o lugar errado -- diretorio inexistente, cwd diferente da raiz,
# caminho renomeado. Com `nullglob` isso e ainda mais traicoeiro que antes,
# porque o glob some sem erro e o script chegaria ao fim dizendo "OK" sem ter
# verificado nada. Este repositorio tem 169 migrations; zero e defeito.
if [[ ${#todos[@]} -eq 0 ]]; then
  echo "  ERRO: nenhum arquivo .sql em '$MIGRATIONS_DIR'."
  echo "        Rode a partir da raiz do repositorio, ou passe o diretorio:"
  echo "        ./scripts/check-migrations.sh caminho/para/migrations"
  echo ""
  echo "FALHOU: validador nao encontrou o que validar."
  exit 1
fi

# ── 1. Arquivos sem número de sequência (ignora .down.sql) ─────────────────
echo "[ Verificando nomenclatura NNNN_descricao.sql ]"
for base in "${todos[@]}"; do
  # Ignora scripts de rollback (.down.sql) e arquivos de documentação (.md)
  [[ "$base" == *.down.sql ]] && continue
  [[ "$base" == *.md ]] && continue
  if [[ ! "$base" =~ ^[0-9]{4}_[a-z0-9_]+\.sql$ ]]; then
    echo "  ERRO: '$base' não segue padrão NNNN_descricao.sql"
    ERRORS=$((ERRORS + 1))
  fi
done

# ── 2. Duplicatas de prefixo (ignora .down.sql) ────────────────────────────
echo "[ Verificando duplicatas de prefixo ]"
declare -A seen_prefixes
# Colisoes historicas de numeracao ja publicadas manualmente no Neon. Renomear
# esses arquivos mudaria a evidencia operacional sem criar um historico de
# migracao confiavel; por isso o validador as registra como divida conhecida,
# mas continua falhando para qualquer nova colisao.
declare -A legacy_duplicate_pairs=(
  ["0200"]="0200_canonicalizar_catalogo_e_aliases.sql|0200_protocolo_por_patologia.sql"
  ["0206"]="0206_articles_unified.sql|0206_precadastro_leitura_anonima_do_token.sql"
)
for base in "${todos[@]}"; do
  [[ "$base" == *.down.sql ]] && continue
  [[ "$base" =~ ^[0-9]{4}_ ]] || continue
  prefix="${base:0:4}"
  if [[ -n "${seen_prefixes[$prefix]+x}" ]]; then
    pair="${seen_prefixes[$prefix]}|$base"
    if [[ "${legacy_duplicate_pairs[$prefix]-}" == "$pair" ]]; then
      echo "  AVISO: Prefixo '$prefix' com colisao historica conhecida: '$base' e '${seen_prefixes[$prefix]}'"
      WARNINGS=$((WARNINGS + 1))
    else
      echo "  ERRO: Prefixo '$prefix' duplicado: '$base' e '${seen_prefixes[$prefix]}'"
      ERRORS=$((ERRORS + 1))
    fi
  else
    seen_prefixes[$prefix]="$base"
  fi
done

# ── 3. Gaps > 5 na sequência (aviso) ───────────────────────────────────────
# Inclui .down.sql de propósito, como na versão anterior: o par tem o mesmo
# número, então o gap é 0 e a contagem não muda.
echo "[ Verificando gaps na sequência ]"
prev=-1
for base in "${todos[@]}"; do
  [[ "$base" =~ ^[0-9]{4}_ ]] || continue
  num=$((10#${base:0:4}))
  if [[ $prev -ge 0 ]]; then
    gap=$((num - prev))
    if [[ $gap -gt 5 ]]; then
      echo "  AVISO: Gap de $gap entre $(printf '%04d' $prev) e $(printf '%04d' $num)"
      WARNINGS=$((WARNINGS + 1))
    fi
  fi
  prev=$num
done

# ── 4. Migrations sem script down ──────────────────────────────────────────
echo "[ Verificando scripts down ]"
MISSING_DOWN=0
TOTAL=0
for base in "${todos[@]}"; do
  [[ "$base" == *.down.sql ]] && continue
  [[ "$base" =~ ^[0-9]{4}_ ]] || continue
  TOTAL=$((TOTAL + 1))
  [[ -n "${existe_arquivo["${base%.sql}.down.sql"]+x}" ]] || MISSING_DOWN=$((MISSING_DOWN + 1))
done
if [[ $MISSING_DOWN -gt 0 ]]; then
  echo "  AVISO: $MISSING_DOWN migration(s) sem script .down.sql"
  WARNINGS=$((WARNINGS + 1))
fi

# ── Resultado ──────────────────────────────────────────────────────────────
echo ""
echo "=== Resultado ==="
echo "Migrations encontradas: $TOTAL"
echo "Erros críticos:  $ERRORS"
echo "Avisos:          $WARNINGS"

if [[ $ERRORS -gt 0 ]]; then
  echo ""
  echo "FALHOU: Corrija os erros críticos antes de prosseguir."
  exit 1
fi

echo ""
echo "OK: Todas as migrations passaram na validação."
exit 0
