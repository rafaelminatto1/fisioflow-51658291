# Fluxos e sequências

## Avaliação inicial

```mermaid
sequenceDiagram
  actor P as Profissional
  participant L as Lançador
  participant API as API de avaliações
  participant E as Editor canônico
  P->>L: seleciona paciente e modelo
  L->>API: cria resposta vazia
  API-->>L: evaluationId
  L->>E: /patients/:id/evaluations/new/:formId
  E->>API: salva respostas reais
```

## Evolução da sessão

```mermaid
sequenceDiagram
  actor P as Profissional
  participant A as Agenda
  participant W as Workspace clínico
  participant API as API de sessões
  participant DB as Postgres
  P->>A: abre atendimento
  A->>W: /session-evolution/:appointmentId
  W->>API: carrega paciente, sessão e versões
  loop durante edição
    W->>API: autosave com versão
    API->>DB: atualiza rascunho no tenant
    API-->>W: versão confirmada
  end
  P->>W: finaliza e assina
  W->>API: finalizar sessão
  API->>DB: status finalized + auditoria
```

## Aplicar protocolo

```mermaid
sequenceDiagram
  actor P as Profissional
  participant D as Dossiê do protocolo
  participant API as API
  participant DB as Postgres
  P->>D: escolhe paciente
  D->>API: POST /patients/:id/protocols
  API->>DB: valida paciente e protocolo no tenant
  API->>DB: cria patient_protocols
  DB-->>API: atribuição ativa
  API-->>D: vínculo criado
  D->>API: GET /protocols/:id/operations
  API-->>D: pacientes, progresso e sessões reais
```

## WhatsApp e financeiro

```mermaid
sequenceDiagram
  actor P as Profissional
  participant UI as Central operacional
  participant API as API tenant-scoped
  participant Provider as Provedor externo
  P->>UI: executa ação
  UI->>API: comando autenticado
  API->>Provider: integração autorizada
  Provider-->>API: estado externo
  API-->>UI: confirmação ou erro recuperável
```
