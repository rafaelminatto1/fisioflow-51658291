# Agenda como rota inicial

## Objetivo

Ao concluir o login ou acessar diretamente a raiz autenticada (`/`), o usuário deve abrir a Agenda com a sidebar principal, em vez de abrir Boards.

## Solução

Manter o login navegando para `/` e alterar o redirecionamento central da rota raiz de `/boards` para `/agenda`. A rota `/agenda` já pertence ao layout autenticado existente, que renderiza a sidebar, portanto nenhuma alteração visual ou estrutural adicional é necessária.

Centralizar a decisão na rota raiz evita duplicar o destino nos diferentes fluxos de autenticação e também torna consistente o acesso direto a `/`.

## Comportamento e erros

As proteções de autenticação existentes permanecem inalteradas. Usuários sem sessão continuam sendo encaminhados para a autenticação; usuários autenticados que acessarem `/` serão redirecionados para `/agenda` com substituição do histórico.

## Validação

Adicionar ou ajustar um teste de roteamento que confirme que `/` redireciona para `/agenda`. Executar o teste direcionado e a verificação de tipos ou lint relevante aos arquivos alterados.
