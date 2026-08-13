# Chamado para o Suporte do GitHub — coleta de lixo pós-purga

**Quando abrir:** depois que o `git filter-repo` e o force-push estiverem
concluídos. Antes disso não adianta.

**Por que é obrigatório:** o force-push remove os objetos das *refs*, mas o
GitHub os mantém como objetos órfãos, acessíveis por URL de SHA direto
(`github.com/<owner>/<repo>/commit/<sha>` e a API de blobs), até que a equipe
deles rode a coleta de lixo. Sem este chamado, a purga remove os arquivos da
navegação normal e **não** do alcance de quem tiver o hash. É o passo mais
esquecido do procedimento e o que decide se a operação valeu.

**Onde abrir:** <https://support.github.com/contact> — categoria "Account or
repository question" / "Other".

---

## Texto sugerido (em inglês; o suporte responde mais rápido)

> **Subject:** Request garbage collection after history rewrite — sensitive data removal
>
> Hello,
>
> I have rewritten the history of the repository `rafaelminatto1/fisioflow-51658291`
> using `git filter-repo` to permanently remove files that contained personal
> health data of patients (subject to Brazilian LGPD, our data protection law)
> and credential material. The rewrite is complete and I have force-pushed all
> refs.
>
> I understand the removed objects remain reachable by direct SHA until garbage
> collection runs on your side. **Could you please run garbage collection on
> this repository so the unreferenced objects become unreachable?**
>
> Context:
> - The repository was public between 2026-05-09 and 2026-08-11. It is now private.
> - Removed content includes patient invoices (PDFs with patient names), a
>   production database dump containing patient records, and credential files.
> - I have already invalidated the credentials involved.
>
> Please let me know if you need anything else from my side.
>
> Thank you.

---

## Antes de enviar, confirme

- [ ] O `filter-repo` rodou e o force-push terminou sem erro
- [ ] `git log --all -- docs/reimbursement-patterns/` retorna vazio
- [ ] `git log --all -- backups/` retorna vazio
- [ ] O repositório está privado
- [ ] O backup forense está guardado fora do repositório
      (`~/fisioflow-forense-2026-08-11/`)

## Depois da resposta deles

Registre a data do pedido e da confirmação no
`incidente-2026-08-11-repo-publico.md`. Se a avaliação jurídica concluir que há
dever de notificar, essa cronologia — exposição, contenção, purga, confirmação
do GitHub — é exatamente o que o relatório de impacto vai precisar.
