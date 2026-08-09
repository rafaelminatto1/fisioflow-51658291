# Modelo de dados tocado

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ PATIENTS : possui
  ORGANIZATIONS ||--o{ PATIENT_PROTOCOLS : isola
  PATIENTS ||--o{ PATIENT_PROTOCOLS : recebe
  EXERCISE_PROTOCOLS ||--o{ PATIENT_PROTOCOLS : instancia
  PATIENTS ||--o{ SESSIONS : realiza
  APPOINTMENTS ||--o| SESSIONS : origina
  EXERCISE_PROTOCOLS ||--o{ PROTOCOL_EXERCISES : contem

  PATIENT_PROTOCOLS {
    uuid id PK
    uuid organization_id FK
    uuid patient_id FK
    uuid protocol_id FK
    text professional_id
    date start_date
    date end_date
    enum status
    int progress
    varchar current_phase
    text notes
    timestamp deleted_at
  }
```

## Invariantes

- Apenas um vínculo `active` não excluído para organização + paciente + protocolo.
- Progresso entre 0 e 100.
- Concluir ou cancelar define a data final quando ela não foi informada.
- Exclusão pela interface é lógica e preserva o histórico.
- Métricas consideram somente sessões posteriores ao início do protocolo.
