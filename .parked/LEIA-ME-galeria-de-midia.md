# Galeria de mídia de exercícios — desconectada do build em 27/08/2026

## O que aconteceu

A feature de galeria (`ExerciseMediaGalleryModal` e ~12 arquivos irmãos) estava
no working tree **sem nunca ter compilado**. Ela bloqueava o deploy da web, que
era necessário para entregar um trabalho de pacientes já pronto, testado e com
as migrações 0200/0201 aplicadas em produção.

**Nenhum arquivo da galeria foi apagado ou movido.** Os 12 continuam exatamente
onde estavam. O que fiz foi reverter um único arquivo rastreado —
`src/components/exercises/ExerciseViewModal.tsx` — para a versão do HEAD. Como
ele era o único vínculo entre a galeria e o grafo de import, o bundler deixou de
enxergar o resto.

## Como retomar

O diff revertido (51 linhas: o import, o botão "Abrir Galeria de Mídia" e o
estado do modal) está em `.parked/galeria-ExerciseViewModal.patch`:

```bash
git apply .parked/galeria-ExerciseViewModal.patch
```

## O que já foi consertado (não precisa refazer)

Três defeitos foram corrigidos e **continuam aplicados** — retomar a feature
começa com eles resolvidos:

1. `src/styles/bundles/exercise-media-gallery.css` usava
   `@reference "../index.css"`. A partir de `src/styles/bundles/` são dois
   níveis até `src/index.css`; todos os outros bundles usam `../../index.css`.
   Isso sozinho quebrava o build inteiro da web.

2. O mesmo arquivo tinha `@apply relative group ...`. `group` é um marcador para
   `group-hover:` nos filhos — não gera CSS, e o Tailwind v4 recusa aplicá-lo.
   Foi removido do `@apply`; nada no CSS nem no `MediaGrid` usa `group-hover`,
   então não houve mudança de comportamento.

3. `bg-clinical-blue`, `ring-clinical-blue` etc. eram usados sem a cor existir no
   tema. O arquivo definia `--clinical-blue` local, mas `@apply` só enxerga
   cores registradas com prefixo `--color-`. Foram adicionadas ao `@theme` de
   `src/index.css` como `--color-clinical-blue` e `--color-clinical-blue-hover`.

## O que falta (bloqueio real)

`src/components/exercises/hooks/useGalleryFocusTrap.tsx` importa
**`focus-trap-react`, que não está no `package.json` nem instalado**:

```
Rolldown failed to resolve import "focus-trap-react"
```

Não instalei porque adicionar dependência é decisão de projeto, e porque este
código nunca passou por um build — quatro defeitos apareceram em sequência, cada
um só visível depois de corrigir o anterior. Provavelmente há mais. Quem retomar
deve rodar `pnpm --filter fisioflow-web build` a cada passo, em vez de assumir
que resolver o import basta.
