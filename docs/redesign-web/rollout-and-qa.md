# Rollout e QA

## Ordem segura

1. Aplicar a migração `0169_patient_protocol_assignments.sql`.
2. Publicar API com endpoints compatíveis `PATCH` e `PUT`.
3. Validar healthcheck e catálogo de testes clínicos.
4. Publicar web.
5. Executar smoke tests de login, agenda, avaliação, evolução e protocolo.

## Rollback

- Web: reverter apenas o artefato web.
- API: reverter o Worker; a tabela nova é compatível e pode permanecer.
- Banco: o down remove política/índices, mas retém dados clínicos por segurança.
- Fontes e logos são artefatos estáticos sem estado.

## Matriz mínima

| Área      | Verificação                                                       |
| --------- | ----------------------------------------------------------------- |
| Tema      | claro, escuro, contraste e fonte local                            |
| Navegação | Sidebar aberta/recolhida, breadcrumbs e deep links                |
| Avaliação | criar agora e agendar                                             |
| Evolução  | carregar, autosave, offline/conflito e finalizar                  |
| Protocolo | aplicar, impedir duplicata ativa, atualizar e excluir logicamente |
| Testes    | catálogo remoto e fallback curado                                 |
| Segurança | dois tenants não enxergam as mesmas atribuições                   |
| Viewport  | 1440×900 e 1280×800                                               |

## Critério de saída

TypeScript web/Worker, build de produção e testes direcionados devem passar. Erros preexistentes tolerados por scripts precisam ser registrados separadamente e não podem mascarar falhas nos arquivos alterados.
