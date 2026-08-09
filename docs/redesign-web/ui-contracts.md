# Contratos de interface

## Shell

- Sidebar expandida: 248 px; recolhida: 76 px.
- `PageHeader` aceita título, subtítulo/descrição, ícone, breadcrumbs, ações e conteúdo auxiliar.
- Foco visível deve permanecer presente em links, botões, tabs, cards acionáveis e comboboxes.
- Animações respeitam `prefers-reduced-motion`.

## Estados obrigatórios

Cada superfície ligada a dados deve tratar:

1. carregamento sem mudança brusca de layout;
2. vazio com próxima ação útil;
3. erro recuperável com nova tentativa;
4. sucesso com feedback curto;
5. ausência de permissão sem revelar dados.

## Regras clínicas

- Avaliação exige paciente e modelo antes da criação.
- Agendamento exige data futura válida.
- Evolução abre a rota canônica do paciente/atendimento.
- Protocolo só exibe dados operacionais da organização autenticada.
- Catálogo de testes continua mostrando a curadoria local quando a sincronização falha.

## Responsividade

O alvo é desktop. Em 1280 px, barras podem quebrar linha e listas podem rolar internamente, mas nenhuma ação primária deve ficar fora da viewport ou depender de hover.
