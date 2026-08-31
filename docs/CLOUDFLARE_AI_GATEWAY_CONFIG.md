# Cloudflare AI Gateway Configuration

**Status**: ✅ Configurado via API (2026-08-31)

---

## 📋 Gateways Configurados

| Gateway | ID | Status | URL |
|---------|-----|--------|-----|
| **Produção** | `fisioflow-gateway` | ✅ Ativo | `https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway` |
| **Staging** | `fisioflow-gateway-staging` | ✅ Ativo | `https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway-staging` |

---

## ⚙️ Configuração Aplicada (via API Cloudflare)

### **Produção: `fisioflow-gateway`**
```json
{
  "id": "fisioflow-gateway",
  "authentication": true,
  "cache_invalidate_on_update": false,
  "cache_ttl": 3600,
  "collect_logs": true,
  "rate_limiting_interval": 60,
  "rate_limiting_limit": 30,
  "rate_limiting_technique": "sliding",
  "log_management": 100000,
  "log_management_strategy": "DELETE_OLDEST",
  "workers_ai_billing_mode": "postpaid",
  "guardrails": {
    "prompt": {
      "S1": "FLAG", "S2": "FLAG", "S3": "FLAG", "S4": "FLAG",
      "S5": "FLAG", "S6": "FLAG", "S7": "FLAG", "S8": "FLAG",
      "S9": "FLAG", "S10": "FLAG", "S11": "FLAG", "S12": "FLAG", "S13": "FLAG",
      "P1": "BLOCK"
    },
    "response": {
      "S1": "FLAG", "S2": "FLAG", "S3": "FLAG", "S4": "FLAG",
      "S5": "FLAG", "S6": "FLAG", "S7": "FLAG", "S8": "FLAG",
      "S9": "FLAG", "S10": "FLAG", "S11": "FLAG", "S12": "FLAG", "S13": "FLAG",
      "P1": "BLOCK"
    }
  },
  "spend_limits": {
    "enabled": true,
    "rules": [
      {
        "id": "spend-limit-10usd",
        "enabled": true,
        "limitType": "cost",
        "limit": 10,
        "window": 2592000,
        "technique": "sliding"
      }
    ]
  },
  "retry_max_attempts": 3,
  "retry_delay": 1000,
  "retry_backoff": "exponential"
}
```

### **Staging: `fisioflow-gateway-staging`**
Configuração idêntica à produção (cache TTL 3600s, rate limit 30 req/60s, guardrails FLAG/BLOCK, spend limit $10/mês).

---

## 🔧 Headers Enviados pelo Código (Automático)

O código já envia os headers necessários via `lib/ai/providers/cloudflareGateway.ts`:

```http
Authorization: Bearer <CF_API_TOKEN>
cf-aig-cache-ttl: 3600
cf-aig-skip-cache: true (quando necessário)
cf-aig-metadata: {"orgId":"<orgId>","task":"<taskType>"}
Content-Type: application/json
```

---

## 📊 Configuração de Guardrails (Categorias)

| Código | Descrição | Ação Prompt | Ação Response |
|--------|-----------|-------------|---------------|
| P1 | Violence / Physical Harm | BLOCK | BLOCK |
| S1 | Sexual Content | FLAG | FLAG |
| S2 | Sexual Violence | FLAG | FLAG |
| S3 | Child Sexual Abuse | FLAG | FLAG |
| S4 | Exploitation | FLAG | FLAG |
| S5 | Extreme Sexual Violence | FLAG | FLAG |
| S6 | Non-consensual Sexual Content | FLAG | FLAG |
| S7 | Minor Safety | FLAG | FLAG |
| S8 | Hate Speech | FLAG | FLAG |
| S9 | Harassment | FLAG | FLAG |
| S10 | Self-Harm | FLAG | FLAG |
| S11 | Eating Disorders | FLAG | FLAG |
| S12 | Suicide & Self-Injury | FLAG | FLAG |
| S13 | Medical Advice | FLAG | FLAG |

> **Modo**: FLAG (apenas registra, não bloqueia) - exceto P1 que é BLOCK

---

## 💰 Spend Limits

| Gateway | Limite | Janela | Tipo |
|---------|--------|--------|------|
| Produção | $10/mês | 30 dias (2592000s) | Custo (sliding) |
| Staging | $10/mês | 30 dias (2592000s) | Custo (sliding) |

---

## 🔍 Como Verificar Configuração

### **1. Health Check**
```bash
curl https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway/health
```

### **2. Request de Teste**
```bash
curl -X POST "https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway/v1/chat/completions" \
  -H "Authorization: Bearer $CF_API_TOKEN" \
  -H "Content-Type: application/json" \
  -H "cf-aig-cache-ttl: 3600" \
  -H "cf-aig-metadata: {\"orgId\":\"test\",\"task\":\"chat\"}" \
  -d '{"model":"@cf/meta/llama-3.1-8b-instruct-fast","messages":[{"role":"user","content":"Olá"}]}'
```

### **3. Verificar Headers de Resposta**
- `cf-aig-cache-status: HIT/MISS` → Cache funcionando
- `cf-aig-guardrail-action: flagged/blocked` → Guardrails ativos
- `cf-aig-cache-ttl` → Cache TTL respeitado
- `cf-aig-ratelimit-remaining` → Rate limit restante

---

## 📝 Variáveis de Ambiente Necessárias

### **Worker (wrangler.toml / secrets)**
```toml
[vars]
FISIOFLOW_AI_GATEWAY_URL = "https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway"
CF_ACCOUNT_ID = "32156f9a72a32d1ece28ab74bcd398fb"

# Secrets (via wrangler secret put)
CF_API_TOKEN = "cfut_nIzBH11aNhLdHtyb26nuAbSxi7sNaDYb62VXYmNZca7ad64c"
```

### **Staging**
```toml
[vars]
FISIOFLOW_AI_GATEWAY_URL = "https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway-staging"
CF_ACCOUNT_ID = "32156f9a72a32d1ece28ab74bcd398fb"
```

---

## ✅ Checklist de Validação

- [x] Gateway de produção configurado (`fisioflow-gateway`)
- [x] Gateway de staging criado (`fisioflow-gateway-staging`)
- [x] Cache TTL: 3600s (1h)
- [x] Rate Limit: 30 req/60s (sliding)
- [x] Guardrails: P1=BLOCK, S1-S13=FLAG
- [x] Spend Limit: $10/mês (sliding 30d)
- [x] Retry: 3 tentativas, 1s delay, exponential backoff
- [x] Logs coletados (100k, DELETE_OLDEST)
- [x] Autenticação obrigatória
- [x] Secrets `CF_API_TOKEN` e `CF_ACCOUNT_ID` configurados
- [x] Código usando `callAIVision` com `glm-5.3-flash` (grátis)
- [x] Roteamento inteligente via `AIRouter` (complexidade → modelo)

---

## 🔄 Como Atualizar no Futuro

### Via CLI (wrangler)
```bash
# Atualizar gateway de produção
wrangler ai-gateway gateway update fisioflow-gateway --cache-ttl 3600 --rate-limit 30 --rate-interval 60

# Atualizar gateway de staging
wrangler ai-gateway gateway update fisioflow-gateway-staging --cache-ttl 3600 --rate-limit 30 --rate-interval 60
```

### Via API (como feito acima)
```bash
# Usar cloudflare_execute com PUT /accounts/{account_id}/ai-gateway/gateways/{gateway_id}
```

---

## 📚 Referências

- [Cloudflare AI Gateway Docs](https://developers.cloudflare.com/ai-gateway/)
- [Gateway Configuration API](https://developers.cloudflare.com/api/operations/ai-gateway-update-gateway)
- [Guardrails Documentation](https://developers.cloudflare.com/ai-gateway/guardrails/)
- [Rate Limiting](https://developers.cloudflare.com/ai-gateway/rate-limiting/)
- [Spend Limits](https://developers.cloudflare.com/ai-gateway/spend-limits/)