# Feature Specification: Portal Web do Paciente (FisioFlow Web Self-Service)

**Branch**: `feature/patient-portal-web`  
**Created**: 2026-09-04  
**Status**: In Progress  
**Reference Skill**: [fisioflow-patient-portal](file:///c:/Users/rafal/OneDrive/Documentos/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/.agents/skills/fisioflow-patient-portal/SKILL.md)  
**Target Region**: São Paulo, SP (Clínica MoocaFisio / Unidade Única)

---

## 1. Visão Geral e Problema

Todos os principais sistemas de gestão em fisioterapia no Brasil (Cliniconect, Ikora, Ninsaúde, EffiClin) oferecem portal web de autoatendimento para o paciente. No FisioFlow, o paciente depende do aplicativo móvel (`apps/patient-app`), gerando alto atrito de instalação, dependência de conta na App Store/Google Play e abandono por pacientes que realizam tratamentos de curta duração ou que possuem menor afinidade tecnológica.

Além disso, a implementação atual da página web `/portal` no monorepo é um protótipo acessível apenas por fisioterapeutas autenticados na tela da clínica, com falhas de segurança no JWT e vazamento da sidebar administrativa.

Esta especificação define o **Portal Web do Paciente** — uma Progressive Web Application (PWA) responsiva, de carregamento instantâneo, acessível diretamente via link seguro no WhatsApp ou navegador, sem necessidade de download em lojas de aplicativos.

---

## 2. Personas

1. **Paciente em Reabilitação (Mariana, 34 anos)**:
   - Sofreu entorse de tornozelo e precisa cumprir exercícios domiciliares diários.
   - Quer abrir o link enviado pelo WhatsApp no celular, assistir ao vídeo do exercício, registrar sua dor e ver sua próxima consulta sem criar senhas complexas.
2. **Paciente Crônico / Idoso (Sr. Carlos, 68 anos)**:
   - Faz tratamento contínuo de dor lombar.
   - Tem dificuldade com senhas e lojas de aplicativos. Precisa entrar apenas digitando seu número de celular e recebendo um código simples de 6 dígitos no WhatsApp ou SMS.
   - Quer consultar recibos para convênio/imposto de renda e pagar faturas com PIX Copia e Cola.
3. **Fisioterapeuta / Responsável Clínico (Dr. Rafael)**:
   - Precisa acompanhar a adesão real do paciente entre as sessões.
   - Publica notas de evolução e orientações seguras em linguagem paciente-amigável.
   - Quer que o paciente confirme presença ou solicite remarcação automaticamente, reduzindo o no-show na clínica.

---

## 3. User Stories & Cenários de Aceitação

### [P1] Autenticação e Casca Visual Segura (Auth & Layout)

#### US-01: Login Sem Senha (OTP via WhatsApp / SMS ou Magic Link)
> **Como** paciente da clínica,  
> **Quero** acessar o portal usando apenas meu telefone cadastrado,  
> **Para que** eu não precise memorizar senhas nem baixar aplicativos pesados.

- **Cenário 1.1: Envio de código OTP com sucesso**  
  **Dado** que informo meu telefone celular (com DDD) na tela `/portal/login`,  
  **Quando** clico em "Enviar Código de Acesso",  
  **Então** o sistema localiza meu cadastro na clínica e envia um código de 6 dígitos por WhatsApp (com fallback SMS).

- **Cenário 1.2: Paciente não cadastrado**  
  **Dado** que digito um telefone que não existe no banco da clínica,  
  **Quando** tento enviar o código,  
  **Então** o sistema exibe uma mensagem amigável: *"Telefone não encontrado. Entre em contato com a clínica pelo WhatsApp para agendar sua primeira consulta"* com botão direto de contato.

- **Cenário 1.3: Validação do OTP e Emissão de Token do Paciente**  
  **Dado** que recebi o código de 6 dígitos,  
  **Quando** preencho o código na tela de validação,  
  **Então** o sistema gera uma sessão isolada de paciente (`patient_jwt`), salva de forma segura e me redireciona para a página inicial do portal `/portal`.

#### US-02: Casca Visual Isolada do Paciente (`PatientWebLayout`)
> **Como** paciente,  
> **Quero** navegar em um portal limpo e intuitivo no celular ou computador,  
> **Para que** eu não veja botões ou menus de administração interna da clínica.

- **Cenário 2.1: Navegação no Celular (Mobile)**  
  **Dado** que acesso o portal em uma tela com largura `< 768px`,  
  **Quando** navego entre as telas,  
  **Então** a navegação ocorre por uma barra inferior fixa (Bottom Navigation: Início, Agenda, Exercícios, Prontuário, Mais), sem sidebar de staff.

- **Cenário 2.2: Navegação no Desktop/Tablet**  
  **Dado** que acesso o portal em tela grande (`>= 768px`),  
  **Quando** a página carrega,  
  **Então** vejo um header superior elegante com o logo da clínica, identificação do paciente, alternador de tema e botão de Logout, sem acesso ao menu profissional.

---

### [P1] Core Clínico e Adesão Terapêutica

#### US-03: Gestão de Agendamentos do Paciente
> **Como** paciente,  
> **Quero** ver minhas consultas agendadas, confirmar presença ou cancelar com antecedência,  
> **Para que** eu organize minha rotina e a clínica gerencie sua grade de horários.

- **Cenário 3.1: Confirmação de Presença**  
  **Dado** que tenho uma consulta agendada para amanhã com status "pendente",  
  **Quando** clico no botão "Confirmar Presença",  
  **Então** o status é atualizado em tempo real para "presenca_confirmada" na agenda da clínica e recebo feedback de confirmação.

- **Cenário 3.2: Cancelamento com Justificativa**  
  **Dado** que não poderei comparecer à consulta,  
  **Quando** clico em "Cancelar Consulta" e preencho o motivo (ex: "Imprevisto de trabalho"),  
  **Então** a consulta é cancelada, liberando a vaga na agenda da clínica, e um alerta é registrado para a recepção.

- **Cenário 3.3: Solicitação de Remarcação**  
  **Dado** que preciso trocar de horário,  
  **Quando** clico em "Solicitar Remarcação",  
  **Então** um modal abre permitindo selecionar turnos de preferência (manhã/tarde/noite) e enviar mensagem para a clínica.

#### US-04: Execução e Feedback de Exercícios Domiciliares (HEP)
> **Como** paciente em tratamento,  
> **Quero** assistir às orientações dos exercícios prescritos e registrar como me senti,  
> **Para que** meu fisioterapeuta ajuste a intensidade na próxima sessão.

- **Cenário 4.1: Visualização do Exercício e Vídeo**  
  **Dado** que meu fisioterapeuta prescreveu uma série de exercícios,  
  **Quando** clico em um exercício na lista,  
  **Então** o player carrega com vídeo (Cloudflare Stream/Vimeo), contagem de séries, repetições e orientações técnicas.

- **Cenário 4.2: Registro com Escala de Dor e Dificuldade**  
  **Dado** que terminei a execução do exercício,  
  **Quando** marco como concluído,  
  **Então** um modal rápido solicita meu nível de dor (0 a 10) e a percepção de esforço (Fácil / Moderado / Difícil), gravando o registro em `patient_exercise_logs`.

- **Cenário 4.3: Bonificação de Gamificação**  
  **Dado** que concluí todos os exercícios do dia,  
  **Quando** a última conclusão é registrada,  
  **Então** recebo pontos de XP, meu streak diário é incrementado e uma celebração visual discreta é exibida.

#### US-05: Visualização Segura de Prontuário e Orientações (Read-Only)
> **Como** paciente,  
> **Quero** ler os resumos e orientações que o fisioterapeuta preparou para mim,  
> **Para que** eu compreenda minha evolução sem ver jargões técnicos inapropriados.

- **Cenário 5.1: Leitura de Notas Publicadas**  
  **Dado** que o fisioterapeuta publicou um resumo de sessão via `PatientPortalDialog`,  
  **Quando** acesso a aba "Prontuário & Evolução",  
  **Então** posso ler as recomendações (ex: "Gelo 15 min 2x ao dia", "Evitar carga na perna esquerda"), com registro automático de leitura em `note_audit_logs`.

- **Cenário 5.2: Gráfico de Redução da Dor**  
  **Dado** que possuo múltiplos registros de dor ao longo das semanas,  
  **Quando** consulto meu progresso,  
  **Então** vejo um gráfico simples demonstrando a queda na escala EVA ao longo do tempo.

---

### [P2] Autoatendimento Financeiro, Documentos e Autoagendamento

#### US-06: Consulta Financeira e Pagamento PIX
> **Como** paciente,  
> **Quero** consultar minhas sessões restantes em pacotes e pagar mensalidades via PIX,  
> **Para que** eu não perca tempo na recepção ao final do atendimento.

- **Cenário 6.1: Consulta de Pacotes de Tratamento**  
  **Dado** que contratei um plano de 10 sessões,  
  **Quando** entro na aba "Financeiro",  
  **Então** visualizo claramente o saldo: *"Realizadas: 4 | Restantes: 6 | Vencimento: 30/10"*.

- **Cenário 6.2: Pagamento com PIX Copia e Cola / QR Code**  
  **Dado** que possuo uma fatura em aberto,  
  **Quando** clico em "Pagar com PIX",  
  **Então** o sistema exibe o QR Code dinâmico e o código "Copia e Cola", com confirmação automática após a liquidação.

- **Cenário 6.3: Download de Recibo e NFS-e**  
  **Dado** que um pagamento foi liquidado com emissão de nota fiscal,  
  **Quando** clico no ícone de recibo,  
  **Então** o PDF oficial da NFS-e / recibo timbrado é baixado instantaneamente para meu dispositivo.

#### US-07: Central de Documentos e Upload de Exames (R2 Storage)
> **Como** paciente,  
> **Quero** enviar meus laudos e exames de imagem direto pelo celular antes da consulta,  
> **Para que** o fisioterapeuta analise com antecedência.

- **Cenário 7.1: Upload de Exame em PDF ou Foto**  
  **Dado** que recebi o resultado de uma Ressonância ou Raio-X,  
  **Quando** faço o upload na aba "Documentos",  
  **Então** o arquivo é armazenado de forma criptografada no bucket Cloudflare R2 da clínica e vinculado ao meu prontuário.

#### US-08: Autoagendamento Online com Grade de Horários Livres
> **Como** paciente com pacote ativo ou consulta avulsa,  
> **Quero** escolher o melhor dia e horário na agenda da clínica,  
> **Para que** eu agende meu atendimento de forma autônoma.

- **Cenário 8.1: Seleção de Vaga Disponível**  
  **Dado** que clico em "Agendar Nova Consulta",  
  **Quando** seleciono o profissional e o dia desejado,  
  **Então** vejo apenas os slots de horário realmente disponíveis na clínica (30 ou 60 min), evitando conflitos e double-booking.

---

### [P3] PWA, Atendimento Imediato e Privacidade LGPD

#### US-09: Instalação PWA sem Loja de Aplicativos
> **Como** paciente frequente,  
> **Quero** fixar o FisioFlow na tela inicial do meu smartphone,  
> **Para que** eu acerte com 1 clique como se fosse um app nativo.

- **Cenário 9.1: Prompt de Instalação na Tela Inicial**  
  **Dado** que visito o portal pelo Safari (iOS) ou Chrome (Android),  
  **Quando** navego pela segunda vez,  
  **Então** o portal exibe um banner discreto explicando como "Adicionar à Tela de Início".

#### US-10: Canal Direto via WhatsApp e Privacidade LGPD
> **Como** paciente,  
> **Quero** falar diretamente com a clínica e ter transparência sobre meus dados,  
> **Para que** eu exerça meus direitos da LGPD e tire dúvidas rápidas.

- **Cenário 10.1: Botão Flutuante de Suporte WhatsApp**  
  **Dado** que clico em "Falar com Fisioterapeuta",  
  **Quando** o WhatsApp abre,  
  **Então** a mensagem já vem contextualizada: *"Olá, sou [Nome do Paciente] e gostaria de tirar uma dúvida sobre meu tratamento no FisioFlow"*.

- **Cenário 10.2: Consentimento e Termos de Uso**  
  **Dado** meu primeiro login no portal,  
  **Quando** a tela inicial abre,  
  **Então** aceito os Termos de Consentimento para Tratamento de Dados de Saúde (LGPD Art. 11), com registro imutável em `patient_consents`.

---

## 4. Requisitos Funcionais (FR)

| ID | Descrição | Prioridade |
| :--- | :--- | :--- |
| **FR-001** | Rota pública de autenticação `/portal/login` com envio de código OTP de 6 dígitos via WhatsApp/SMS. | **P1** |
| **FR-002** | Validação de OTP e geração de JWT seguro de paciente (`patient_jwt`) assinado e validado de forma consistente. | **P1** |
| **FR-003** | Rota `/portal` isolada em layout exclusivo (`PatientWebLayout`), sem vazamento da barra lateral de funcionários. | **P1** |
| **FR-004** | Middleware `requirePatientAuth` no backend injetando corretamente `c.set("patient", ...)` e `c.set("user", ...)` para evitar `TypeError`. | **P1** |
| **FR-005** | Visualização de próximas consultas e histórico com consumo estrito de `/api/patient-portal/appointments`. | **P1** |
| **FR-006** | Ação de confirmar presença via `POST /api/patient-portal/appointments/:id/confirm`. | **P1** |
| **FR-007** | Ação de cancelamento de consulta com justificativa via `POST /api/patient-portal/appointments/:id/cancel`. | **P1** |
| **FR-008** | Lista de exercícios do dia (HEP) com visualização de séries, repetições e player de vídeo. | **P1** |
| **FR-009** | Modal de conclusão de exercício com captura de dor (0-10), dificuldade percebida e persistência em `patient_exercise_logs`. | **P1** |
| **FR-010** | Aba de Prontuário & Evolução consumindo `/api/patient-portal/notes` para leitura de notas públicas com auditoria. | **P1** |
| **FR-011** | Gráfico de evolução da dor baseado no histórico de atendimentos e registros diários. | **P1** |
| **FR-012** | Painel financeiro exibindo faturas em aberto e pacotes de sessões contratadas. | **P2** |
| **FR-013** | Emissão de cobrança PIX instantânea com QR Code e Copia e Cola para pagamento de faturas. | **P2** |
| **FR-014** | Download direto de recibos de pagamento e arquivos XML/PDF de NFS-e emitidos pela Focus NFe. | **P2** |
| **FR-015** | Upload de laudos médicos e exames de imagem direto para Cloudflare R2 com geração de presigned URL. | **P2** |
| **FR-016** | Grade de horários livres da clínica para autoagendamento online pelo paciente. | **P2** |
| **FR-017** | Link direto de acesso à sala de Telemedicina (Jitsi Meet) em consultas remotas. | **P2** |
| **FR-018** | Botão contextual para suporte imediato via WhatsApp oficial da clínica. | **P3** |
| **FR-019** | Central de privacidade com termo de consentimento LGPD registrado no primeiro acesso. | **P3** |
| **FR-020** | Configuração PWA (`manifest.json` e Service Worker de cache de assets) para fixação na tela inicial. | **P3** |

---

## 5. Critérios de Sucesso Mensuráveis (SC)

- **SC-001 (Zero Quebras de Auth)**: 100% das chamadas autenticadas de pacientes respondem sem erro de algoritmo JWT (`alg mismatch`) ou falhas de `undefined organizationId`.
- **SC-002 (Isolamento de Layout)**: 0 ocorrências de componentes administrativos da clínica (sidebar de pacientes, faturamento geral, logs) visíveis para usuários do portal do paciente.
- **SC-003 (Tempo de Carregamento)**: Carregamento inicial do portal web em conexões 4G no celular com LCP (Largest Contentful Paint) `< 1.8s`.
- **SC-004 (Taxa de Conclusão HEP)**: Pacientes conseguem abrir o exercício e salvar o feedback de dor e esforço em menos de 3 toques na tela.
- **SC-005 (Conformidade LGPD)**: 100% dos acessos a notas clínicas e exames auditados com registro imutável em `note_audit_logs`.
