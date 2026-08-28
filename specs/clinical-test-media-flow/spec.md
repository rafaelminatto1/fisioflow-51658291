# Fluxo de mídia de testes clínicos

## User stories

### P1 — Mídia clínica isolada
Como profissional, quero adicionar mídia a um teste clínico sem ver campos de exercício, para que o cadastro corresponda ao contexto clínico.

### P2 — Reutilização explícita
Como profissional, quero selecionar uma mídia de exercício somente quando escolher essa fonte, sem misturar as bibliotecas.

### P3 — Persistência segura
Como organização, quero que mídias sejam gravadas no tenant correto e referenciadas no teste sem URLs inválidas.

## Acceptance scenarios

- Ao abrir qualquer seletor de mídia no teste clínico, a fonte inicial é “Testes Clínicos”.
- O upload clínico não solicita categoria, dificuldade, equipamento ou parte do corpo.
- Capa, posições inicial/final aceitam somente imagens; galeria adicional aceita imagens e vídeos.
- “Exercícios” é uma fonte opcional separada e mantém os filtros específicos de exercícios.
- Upload clínico cria item em `media_gallery` e não em `exercise_videos`.
- Salvar o teste persiste URLs nos campos clínicos existentes.
- URL vazia, resposta incompleta ou item de outro tenant não pode ser selecionado.
- Falha no cadastro da galeria tenta remover o objeto R2 recém-enviado; cancelar o formulário não cria exercício falso.
