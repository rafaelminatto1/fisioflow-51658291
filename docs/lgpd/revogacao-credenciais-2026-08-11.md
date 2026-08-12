# Revogação das credenciais expostas

**Contexto:** o repositório era público de 09/mai a 11/ago. Quatro credenciais
estavam no histórico. Este documento diz o que fazer com cada uma — e a
conclusão é que **apenas uma exige trabalho real**.

Premissa que barateia tudo: o sistema não está em uso operacional. Revogar não
derruba usuário nenhum. Este é o momento mais barato que vai existir.

---

## Resumo

| Credencial | Situação verificada | Ação |
| --- | --- | --- |
| Chaves Supabase (`.env`) | Supabase substituído pelo Neon; **zero referências** no código | Só apagar do histórico |
| `DB_PASS` + `ABLY_API_KEY` (`functions/.env.yaml`) | O diretório `functions/` **não existe mais**; Cloud SQL sem referências; Ably só em `.txt` de review, arquivo `.disabled`, `.d.ts` gerado e script arquivado | Só apagar do histórico |
| Certificado iOS (`.key`, `.p12`, `.pem`, `.cer`) | Builds iOS rodam (06 e 07/ago) usando `secrets.APPLE_CERTIFICATE_P12_BASE64` do GitHub, **não** o arquivo commitado, que saiu da árvore em abril | Confirmar e revogar por higiene |
| `GOOGLE_CLIENT_SECRET` | **Em uso**: `googleCalendar/client.ts`, `social-providers.ts`, `wearables.ts` | **Rotacionar** |

---

## 1. Google OAuth — o único que exige trabalho

### Passo 0 — descobrir se está sequer configurado

O código trata o secret como opcional: `apps/api/src/lib/googleCalendar/client.ts:6`
retorna `null` quando ele falta. Se nunca foi configurado em produção, a
integração está dormente e não há o que rotacionar — basta revogar no Google.

```bash
cd apps/api
npx wrangler secret list --env production
```

Procure por `GOOGLE_CLIENT_SECRET` (e por `GOOGLE_AUTH_CLIENT_SECRET`, que
`social-providers.ts:23` aceita como alternativa).

- **Não aparece** → integração dormente. Pule para o passo 3, só revogue.
- **Aparece** → siga os passos 1 a 3.

### Passo 1 — gerar o novo secret

1. Abra <https://console.cloud.google.com/apis/credentials>
2. Selecione o projeto usado pelo FisioFlow
3. Em **OAuth 2.0 Client IDs**, abra o client usado pela integração de Calendar
   e wearables
4. Clique em **Add secret**. O Google permite dois secrets ativos ao mesmo
   tempo — é o que torna a troca sem downtime possível
5. Copie o novo valor

### Passo 2 — atualizar no Worker

```bash
cd apps/api
npx wrangler secret put GOOGLE_CLIENT_SECRET --env production
# cole o novo valor quando pedir
```

Se `wrangler secret list` também mostrou `GOOGLE_AUTH_CLIENT_SECRET`, repita
para ele.

Depois, redeploy para o Worker pegar o valor novo:

```bash
# pelo CI, que é o caminho recomendado:
gh workflow run production.yml
```

Verifique: `curl -fsS https://api-pro.moocafisio.com.br/api/health`

### Passo 3 — revogar o antigo

De volta ao Google Cloud Console, no mesmo OAuth client, **delete o secret
antigo**. Só faça isso depois de confirmar que o novo está funcionando — se
pular o passo 2, a integração de Calendar para de funcionar.

---

## 2. Certificado iOS — confirmar antes de agir

A evidência sugere que o certificado exposto está obsoleto, mas não prova.

**Como confirmar, leva dois minutos:** abra
<https://developer.apple.com/account/resources/certificates/list> e veja os
certificados de distribuição. Se existir um com data **posterior a abril/2026**,
o exposto foi substituído e está morto — revogue por higiene.

Se o certificado ativo **for** o de abril, então ele é o mesmo que vazou. Nesse
caso: gere um novo, atualize o secret `APPLE_CERTIFICATE_P12_BASE64` no GitHub
(`gh secret set`), e revogue o antigo no portal da Apple.

Risco de um certificado de distribuição vazado: permite assinar apps como se
fossem seus. Não dá acesso à App Store sem a conta, mas permite distribuição
fora dela.

---

## 3. Supabase, Cloud SQL e Ably — nada a fazer além de apagar

Verificado no código, não presumido:

- **Supabase**: `rg -l "supabase"` em `src`, `apps` e `packages` retorna vazio.
  A migração para Neon foi completa.
- **Cloud SQL** (`DB_PASS`): `rg -l "CLOUD_SQL"` retorna vazio, e o diretório
  `functions/` — dono daquele arquivo de ambiente — não existe mais.
- **Ably**: as únicas ocorrências são um `.txt` de review em `packages/jules`,
  um arquivo `.disabled`, um `.d.ts` gerado e um script em `scripts/archive/`.
  Nenhum código vivo.

Se algum desses serviços ainda tiver conta ativa em seu nome, vale revogar a
chave no painel por higiene — mas nada no FisioFlow depende delas.

---

## O que este documento não resolve

Revogar credencial impede uso futuro. **Não desfaz** o que foi acessado no
período de exposição. Para o dado de paciente — o dump e as 158 notas fiscais —
não existe equivalente a "rotacionar": esse é o resíduo irreversível do
incidente, e é sobre ele que a avaliação jurídica em `incidente-2026-08-11-repo-publico.md`
se aplica.
