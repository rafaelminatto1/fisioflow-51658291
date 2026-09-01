# Feature "browser automation" — destravada em 31/08/2026

## O que aconteceu

`src/features/browser-automation/pages/BrowserAgentsPage.tsx` **desapareceu do
disco**. O arquivo nunca foi commitado (era untracked), não está em nenhum
stash e não sobrou como objeto solto no git — é irrecuperável por aqui.

Com ele ausente, `src/routes/browserAutomation.tsx` importava um módulo
inexistente e o Vite parava de compilar:

```
Failed to resolve import "@/features/browser-automation/pages/BrowserAgentsPage"
from "src/routes/browserAutomation.tsx". Does the file exist?
```

Como `src/routes/index.tsx` reexporta esse arquivo e `router.tsx` monta a rota,
o erro derrubava o **dev server inteiro** — a agenda e todo o resto pararam de
carregar, não só a rota de automação.

## O que foi feito

Para devolver o ambiente ao ar sem apagar trabalho:

- `browserAutomation.tsx` foi movido para cá (não deletado);
- a rota deixou de ser referenciada em `src/routes/index.tsx` e
  `src/routes/router.tsx`;
- `BrowserAgentsPage.test.tsx` foi **recuperado** de um objeto solto do git
  (`git cat-file -p 714a05b1…`) e preservado aqui. Ele descreve a interface
  esperada do componente perdido e serve de ponto de partida para reescrevê-lo.

## Como retomar

1. Recriar `src/features/browser-automation/pages/BrowserAgentsPage.tsx`
   exportando `BrowserAgentsPage`. O teste preservado mostra o contrato:
   consome `browserJobsApi` (`list`, `create`, `getById`, `cancel`) de
   `src/features/browser-automation/services/browserJobsApi`.
2. Repor `browserAutomation.tsx` em `src/routes/` — ele já está no formato
   correto (exporta ELEMENTOS JSX, não o retorno de `createRoutesFromElements`;
   ver o commit "fix(rotas)" para o porquê).
3. Voltar as duas linhas em `src/routes/index.tsx` e `src/routes/router.tsx`.

Confirme com `pnpm --filter fisioflow-web build` antes de commitar: foi
exatamente esse tipo de import pendente que travou o ambiente.
