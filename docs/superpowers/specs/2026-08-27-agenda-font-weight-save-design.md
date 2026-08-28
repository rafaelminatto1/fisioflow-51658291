# Restaurar peso da fonte e salvamento da aparência da agenda

## Contexto

A versão publicada da aba **Agenda → Configurações → Aparência** não oferece mais o controle **Peso da Fonte** e não apresenta ações explícitas para salvar ou descartar alterações. As correções existem em uma branch antiga, mas os commits misturam mudanças não relacionadas à agenda.

## Objetivo

Restaurar somente a funcionalidade de aparência da agenda na linha atual da `main`, sem incorporar mudanças de Wiki, sidebar ou outras áreas presentes na branch de origem.

## Comportamento

- Exibir **Peso da Fonte** no bloco **Estilo Visual**, seguindo o mesmo padrão dos demais campos.
- Oferecer Normal (`normal`/400), Média (`medium`/500), Semibold (`semibold`/600), Negrito (`bold`/700) e Extra Negrito (`extrabold`/800).
- Refletir a opção escolhida imediatamente no preview, mantendo-a como alteração pendente.
- Exibir **Alterações não salvas**, **Descartar** e **Salvar alterações** após qualquer mudança.
- **Salvar alterações** sincroniza primeiro com o perfil remoto e, após o sucesso, consolida o estado como último valor salvo localmente.
- **Descartar** restaura o último estado salvo, inclusive no preview.
- Preservar a confirmação ao trocar de aba com mudanças pendentes.
- Aplicar e persistir o peso separadamente para Dia, Semana e Mês. **Copiar para todas** atualiza o rascunho das três visões até o usuário salvar.

## Arquitetura e dados

O campo `fontWeight` será restaurado em `AgendaViewAppearance`, no estado padrão, nas variáveis CSS consumidas pelos cards e nas operações do hook. A aba manterá um rascunho separado do último estado persistido e registrará corretamente `isDirty`, `save` e `discard` no `TabSaveHandle`.

Não haverá migração de banco. Perfis antigos sem `fontWeight` usarão **Extra Negrito** como fallback compatível.

## Tratamento de falhas

- Se a sincronização remota falhar, a alteração continua pendente para nova tentativa.
- O botão de salvar fica desabilitado durante a sincronização.
- Dados antigos ou incompletos continuam válidos pelos valores padrão atuais.

## Testes de aceitação

1. A aba renderiza **Peso da Fonte** com as cinco opções.
2. Alterar o peso atualiza o preview e exibe a barra de alterações pendentes.
3. Salvar persiste a escolha, sincroniza e remove o estado pendente após sucesso.
4. Descartar restaura o valor salvo e o preview correspondente.
5. **Copiar para todas** inclui `fontWeight` no rascunho.
6. O card real da agenda consome o peso selecionado.
7. Configurações legadas sem o campo carregam com o fallback esperado.

## Fora de escopo

- Mesclar integralmente `feature/board-header-simplification`.
- Alterar a identidade visual geral.
- Modificar Wiki, sidebar, evidências clínicas ou dependências.
