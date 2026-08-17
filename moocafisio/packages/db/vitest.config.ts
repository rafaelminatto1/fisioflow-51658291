import { defineConfig } from 'vitest/config'

// `root` confina a varredura a este pacote. Sem isso o vitest sobe a árvore de
// diretórios e acaba rodando a suíte do repositório legado — fronteira que o
// moocafisio não pode cruzar.
export default defineConfig({
  root: import.meta.dirname,
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
