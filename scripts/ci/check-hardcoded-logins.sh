#!/usr/bin/env bash
#
# Gate contra senha de login escrita no codigo.
#
# POR QUE ESTE GATE EXISTE
# ------------------------
# A senha real do dono da clinica ficou escrita em 25 arquivos rastreados
# (scripts de captura de tela, auditorias de producao, fixtures de E2E) por meses.
# Nenhum controle existente pegou:
#
#   - `secret-scan` roda TruffleHog com `--only-verified`: reconhece formato de
#     chave de API de provedor conhecido. Senha de pessoa nao tem formato, entao
#     e invisivel para ele por construcao.
#   - `check-tracked-secrets.sh` olha tipo e tamanho de arquivo. Uma senha e uma
#     string curta dentro de um .mjs legitimo — passa por baixo desse eixo.
#
# Este gate cobre o terceiro eixo: literal com cara de credencial em contexto de
# login. Nao tenta adivinhar toda string secreta do mundo; procura o padrao
# especifico que causou o problema.
#
# Uso:  bash scripts/ci/check-hardcoded-logins.sh
# Saida: 0 = limpo, 1 = bloqueado.

set -uo pipefail

status=0

# ---------------------------------------------------------------------------
# Valores obviamente ficticios usados como fixture. Mantenha a lista curta:
# cada entrada e uma excecao que enfraquece o gate.
# ---------------------------------------------------------------------------
# Por convencao, fixture sintetica comeca por test/teste/senha/secret/fake/dummy/
# example. Credencial real de pessoa nao segue esse padrao — e foi assim que
# A credencial real se destacava justamente por nao seguir essa convencao.
DUMMY_RE='^(new-secret|[Tt]est|[Tt]este|[Ss]enha|[Ss]ecret|super-secret|[Ff]ake|[Dd]ummy|[Ee]xample|[Pp]laceholder|[Cc]hangeme|password|passwd|123456|admin|foo|bar)'

# Campo de senha preenchido com literal: page.fill('input[type="password"]', 'x')
preenchimentos=$(
  git ls-files -z |
    xargs -0 grep -nE "fill\(\s*['\"][^'\"]*password[^'\"]*['\"]\s*,\s*['\"][^'\"]{4,}['\"]" 2>/dev/null |
    grep -vE "process\.env|os\.environ|import\.meta\.env" || true
)

# Atribuicao a identificador de senha: PASSWORD = "x" | password: 'x'
atribuicoes=$(
  git ls-files -z |
    xargs -0 grep -nEi "(password|senha|passwd)\s*[:=]\s*['\"][^'\"]{6,}['\"]" 2>/dev/null |
    grep -vE "process\.env|os\.environ|import\.meta\.env|\.env|apiKey|placeholder" || true
)

suspeitos=""

# Filtro que separa credencial de rotulo de interface. Um valor so e suspeito se
# PARECE senha: sem espaco, >= 8 caracteres, com digito e com caractere especial.
# Assim "Confirmar Senha" (tem espaco), "Password" (sem digito) e "ForgotPassword"
# saem de cena, e uma credencial real fica.
parece_senha() {
  local v="$1"
  [ ${#v} -ge 8 ] || return 1
  case "$v" in
    *" "*) return 1 ;;   # rotulo, nao credencial
    *'$'*) return 1 ;;   # interpolacao de shell/template
    *"{"*) return 1 ;;   # template literal
  esac
  printf '%s' "$v" | grep -q '[0-9]' || return 1
  printf '%s' "$v" | grep -q '[^a-zA-Z0-9]' || return 1
  return 0
}

while IFS= read -r linha; do
  [ -z "$linha" ] && continue
  valor=$(printf '%s' "$linha" | grep -oE "['\"][^'\"]{4,}['\"]" | tail -1 | tr -d "\"'")
  printf '%s' "$valor" | grep -qE "$DUMMY_RE" && continue
  parece_senha "$valor" || continue
  suspeitos="${suspeitos}${linha}"$'
'
done <<< "$preenchimentos"$'
'"$atribuicoes"

if [ -n "${suspeitos//[$'\n\t ']/}" ]; then
  status=1
  echo "::error::Credencial de login escrita no codigo"
  echo
  printf '%s' "$suspeitos" | sed 's/^/  /'
  echo
  echo "Como resolver:"
  echo "  - leia de ambiente: process.env.E2E_LOGIN_PASSWORD (ou os.environ, em Python);"
  echo "  - documente a variavel em .env.example, sem o valor;"
  echo "  - se for mesmo um valor ficticio de fixture, adicione a DUMMY_RE em"
  echo "    scripts/ci/check-hardcoded-logins.sh, com justificativa."
  echo
  echo "Lembre: tirar do codigo nao tira do historico do git. Troque a senha."
else
  echo "OK — nenhuma credencial de login literal em arquivo rastreado."
fi

exit "$status"
