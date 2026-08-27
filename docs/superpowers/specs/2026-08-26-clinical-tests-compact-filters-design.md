# Biblioteca de Testes — filtros compactos

## Objetivo

Reduzir o espaço vertical e o ruído visual da Biblioteca de Testes, permitindo que o profissional encontre um teste e alcance os resultados com menos varredura visual.

## Decisão de UX

A área de filtros será organizada como um painel compacto de duas linhas em telas largas (a partir de 1280 px):

1. título e total do acervo à esquerda; busca e seletor de visualização à direita;
2. categorias em chips compactos e regiões anatômicas em um único seletor `Região`, que exibe a seleção atual.

O conjunto cabe em uma faixa sem rolagem horizontal: as quatro categorias permanecem visíveis e o seletor concentra a lista maior de regiões. Entre 768 e 1279 px, os controles podem quebrar em no máximo duas linhas. Abaixo de 768 px, busca e filtros ocupam a largura disponível, mantendo cada grupo em sua própria linha curta. Nenhum rótulo clínico será truncado.

O cabeçalho terá somente um indicador textual: sem filtros, `86 testes`; com filtros ativos, `12 de 86 testes`. Ele permanecerá junto ao título e substituirá qualquer contador isolado.

## Remoções

- seção completa de clusters diagnósticos;
- faixa informativa de curadoria clínica;
- contador isolado em caixa própria;
- contagens individuais dentro dos chips;
- estado e lógica de filtragem por cluster, hoje locais à página e sem parâmetros de URL ou persistência.

## Comportamento preservado

- busca por nome, estrutura ou região e atalho `/`;
- filtros por categoria e região anatômica;
- limpeza da busca e dos filtros;
- alternância entre grade e lista;
- criação, abertura, edição e exclusão de testes;
- estados de carregamento, erro e resultado vazio.

## Direção visual

Interface clínica utilitária, clara e densa, com superfícies sólidas. Chips e controles terão 30 px de altura no desktop e 40 px no mobile, espaçamento de 4 px entre alvos, seleção em azul sólido e estados de foco visíveis. O grid ficará imediatamente abaixo dos filtros, sem faixas intermediárias.

O grupo terá o rótulo visual e semântico `Categorias`; o seletor terá o rótulo acessível `Região anatômica`. A opção `Todas as regiões` representa ausência de filtro, e a região selecionada aparece no gatilho do seletor.

## Responsividade e acessibilidade

- preservar `aria-pressed`, rótulos dos controles e navegação por teclado;
- manter alvos interativos com pelo menos 40 px de altura no mobile e espaçamento de 4 px;
- evitar truncar rótulos clínicos importantes;
- não depender somente de cor para comunicar foco ou seleção.

## Verificação

- testes de TypeScript e lint dos arquivos alterados;
- teste da filtragem, busca, limpeza e troca de visualização;
- confirmar que criar, abrir, editar e excluir continuam acessíveis;
- confirmar por teclado e leitor de tela os rótulos, foco e estados `aria-pressed`;
- inspeção visual em 1440 px, 1280 px, 1279 px, 1024 px e 390 px: duas linhas no desktop largo, no máximo duas linhas de controles em tablet e grupos curtos sem truncamento ou rolagem lateral no mobile.
