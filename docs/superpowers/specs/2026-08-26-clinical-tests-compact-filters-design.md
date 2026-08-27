# Biblioteca de Testes — filtros compactos

## Objetivo

Reduzir o espaço vertical e o ruído visual da Biblioteca de Testes, permitindo que o profissional encontre um teste e alcance os resultados com menos varredura visual.

## Decisão de UX

A área de filtros será organizada como um painel compacto de duas linhas no desktop:

1. título e total do acervo à esquerda; busca e seletor de visualização à direita;
2. categorias e regiões anatômicas em chips compactos, com a quantidade filtrada apresentada de forma discreta.

Em telas menores, os controles poderão quebrar de linha de maneira previsível. Os chips mantêm área de toque acessível e podem usar rolagem horizontal apenas quando o espaço móvel não comportar o conjunto.

## Remoções

- seção completa de clusters diagnósticos;
- faixa informativa de curadoria clínica;
- contador isolado em caixa própria;
- contagens individuais dentro dos chips;
- estado e lógica de filtragem por cluster que deixarem de ter consumidor.

## Comportamento preservado

- busca por nome, estrutura ou região e atalho `/`;
- filtros por categoria e região anatômica;
- limpeza da busca e dos filtros;
- alternância entre grade e lista;
- criação, abertura, edição e exclusão de testes;
- estados de carregamento, erro e resultado vazio.

## Direção visual

Interface clínica utilitária, clara e densa, com superfícies sólidas. Chips terão 28–30 px de altura visual, seleção em azul sólido e estados de foco visíveis. O grid ficará imediatamente abaixo dos filtros, sem faixas intermediárias.

## Responsividade e acessibilidade

- preservar `aria-pressed`, rótulos dos controles e navegação por teclado;
- manter alvos interativos confortáveis no mobile;
- evitar truncar rótulos clínicos importantes;
- não depender somente de cor para comunicar foco ou seleção.

## Verificação

- testes de TypeScript e lint dos arquivos alterados;
- teste da filtragem, busca, limpeza e troca de visualização;
- inspeção visual em desktop e viewport móvel, se o ambiente local estiver disponível.
