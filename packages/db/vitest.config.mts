import { defineConfig } from 'vitest/config';

/**
 * Config local do pacote de banco.
 *
 * O config da raiz reexporta o de `apps/web`, cujo `include` cobre apenas
 * `.ts`/`.tsx` — os testes deste pacote incluem `.mjs` (o verificador de
 * baseline e um script Node puro, sem build). Sem este arquivo, `vitest run`
 * aqui simplesmente nao encontra teste nenhum e sai... verde, o que e
 * exatamente o tipo de falha silenciosa que estes testes existem para impedir.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'scripts/**/*.{test,spec}.mjs'],
    environment: 'node',
    passWithNoTests: false,
  },
});
