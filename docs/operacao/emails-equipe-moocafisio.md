# E-mails da equipe em `@moocafisio.com.br`

## Por que isso é pré-requisito, e não cosmético

Dos 15 perfis da clínica, **só o do Rafael tem e-mail real**. Todos os outros
estão em `@sem-acesso.invalid` — inclusive as 3 fisioterapeutas ativas (Amanda,
Gabriele, Letícia). Só existem 3 contas em `neon_auth."user"`, as três do Rafael.
Os demais perfis têm `user_id` preenchido, mas com um valor que não corresponde a
conta nenhuma: ninguém além dele consegue entrar no sistema.

Sem endereço que receba mensagem, não há convite; sem convite, não há acesso —
e nenhuma feature que dependa de o profissional operar o sistema (designar
estagiário, o estagiário editar a conduta) sai do papel.

## O que o Cloudflare faz e o que não faz

O **Email Routing já está ativo** em `moocafisio.com.br`: os MX apontam para
`route1/2/3.mx.cloudflare.net` e o SPF já tem `include:_spf.mx.cloudflare.net`.

É gratuito e ilimitado em endereços, mas **só encaminha**. Não cria caixa postal,
não dá webmail, e não permite *enviar* como `amanda@moocafisio.com.br` — para
enviar seria preciso um SMTP de terceiro.

Para destravar o login, encaminhamento basta: a pessoa recebe o convite e a
verificação no e-mail pessoal dela e autentica normalmente.

> O "Email Service / Email Sending" do Cloudflare é outra coisa: envio
> transacional a partir de Worker. Não serve como caixa de pessoa.

## Por que o histórico não se perde

`public.auth_resolve_perfil` (migration `0181`) resolve o perfil primeiro por
`user_id` e, se não achar, **por e-mail** — e o `auth.ts` corrige o `user_id` em
seguida. Então, se `profiles.email` for exatamente o endereço usado no cadastro,
a pessoa cai no perfil que já existe e o histórico segue ligado a ela.

**É por isso que a ordem importa.** Se a Amanda se cadastrar com um endereço que
não está em `profiles.email`, o sistema cria um perfil novo e os **5.874
atendimentos** dela ficam órfãos no perfil antigo.

## Endereços

Os locais já seguem a convenção certa nos placeholders, então é troca de domínio.

### Pessoas ativas (7)

| Nome | Endereço | Papel |
| --- | --- | --- |
| Amanda Notoya | `amanda.notoya@moocafisio.com.br` | fisioterapeuta |
| Gabriele Nunes | `gabriele.nunes@moocafisio.com.br` | fisioterapeuta |
| Letícia França Freire | `leticia.franca@moocafisio.com.br` | fisioterapeuta |
| Bruna | `bruna@moocafisio.com.br` | estagiária |
| Gabriel Lira | `gabriel.lira@moocafisio.com.br` | estagiário |
| Larissa | `larissa@moocafisio.com.br` | estagiária |
| Monalisa | `monalisa@moocafisio.com.br` | estagiária |

Perfis inativos (Isabella, Luiza, Fábio, Lucas G., Lucas C., Millena, Lucas B.)
ficam de fora: não precisam de acesso, e o seletor já exibe cada um como
"— inativo" nos registros que assinaram.

### Institucionais (4 + catch-all)

| Endereço | Destino sugerido |
| --- | --- |
| `contato@moocafisio.com.br` | recepção |
| `agendamento@moocafisio.com.br` | recepção |
| `financeiro@moocafisio.com.br` | Rafael |
| `nfse@moocafisio.com.br` | Rafael (o sistema emite NFS-e e guia de convênio) |
| catch-all (`*@`) | Rafael |

> O catch-all aceita qualquer endereço inexistente do domínio. É conveniente e
> costuma atrair spam — se incomodar, desligar depois é um clique.

## O que já está criado (via `wrangler email routing`)

Conta `32156f9a72a32d1ece28ab74bcd398fb`, zona `moocafisio.com.br`
(`a5467f4c307c538e13154c97802788e4`).

Antes: **zero regras** e catch-all desabilitado com ação `drop` — tudo que chegava
no domínio era descartado silenciosamente.

| Regra | Id | Destino |
| --- | --- | --- |
| `contato@` | `90111dc5e7d442bab4fcf4aff5c7c894` | rafaelstarton@gmail.com |
| `agendamento@` | `c21d1b57683549aca2c0766d61e83d95` | rafaelstarton@gmail.com |
| `financeiro@` | `765064db8afb48beba4d8a478ce6b84b` | rafaelstarton@gmail.com |
| `nfse@` | `f1429159943346a585d34ce507419e29` | rafaelstarton@gmail.com |
| catch-all | — | rafaelstarton@gmail.com |

Todas apontam para `rafaelstarton@gmail.com` porque **é o único destino
verificado na conta**. `contato@` e `agendamento@` deveriam ir para a recepção:
repontar assim que o endereço dela for verificado, com

```bash
wrangler email routing rules update moocafisio.com.br <rule-id>   --zone-id a5467f4c307c538e13154c97802788e4   --action-type forward --action-value recepcao@exemplo.com
```

### Consequência do catch-all

Com ele ligado, **qualquer** endereço do domínio já entrega — inclusive os 7 das
pessoas. Ou seja, um convite para `amanda.notoya@moocafisio.com.br` chega hoje na
caixa do Rafael, não na da Amanda.

Isso destrava o cadastro imediatamente, mas significa que o Rafael concluiria o
onboarding e definiria a senha de cada um. Se a preferência for que cada pessoa
cuide da própria conta, o caminho é criar uma regra por pessoa apontando para o
e-mail pessoal dela — cada regra exige que a pessoa verifique o destino antes:

```bash
wrangler email routing addresses create <email-pessoal>   # dispara a verificação
wrangler email routing rules create moocafisio.com.br   --zone-id a5467f4c307c538e13154c97802788e4   --name amanda --match-type literal --match-field to   --match-value amanda.notoya@moocafisio.com.br   --action-type forward --action-value <email-pessoal>
```

Regra específica tem precedência sobre o catch-all.

## Estado: e-mails trocados, convites pendentes

O `UPDATE` foi aplicado em produção. Os 7 perfis ativos passaram para
`@moocafisio.com.br`; os 7 inativos ficaram como estavam, de propósito.

Verificado depois: 0 perfis ativos ainda em `@sem-acesso.invalid`, **0 e-mails
duplicados** (duplicata deixaria o `auth_resolve_perfil` ambíguo e ele poderia
casar a pessoa com o perfil errado), o e-mail do admin intocado e os 15.082
atendimentos ainda ligados aos seus perfis.

### Segurança: o efeito colateral de tornar os endereços previsíveis

Migrar a equipe para `nome@moocafisio.com.br` expôs um buraco que já existia:

- o cadastro é **aberto** (o token de convite só pré-preenche o e-mail);
- `auth_resolve_perfil` casa o perfil **por e-mail** quando o `user_id` não bate;
- `auth.ts` então **reescreve o `user_id` do perfil** para a conta que logou;
- não havia checagem de e-mail verificado em lugar nenhum — nem na função, nem
  em `auth.ts`, nem no `ProtectedRoute`.

Ou seja: registrar-se com `amanda.notoya@moocafisio.com.br` dava o perfil da
Amanda — organização, papel de fisioterapeuta e acesso ao prontuário. Com
`@sem-acesso.invalid` era preciso adivinhar uma convenção interna; com o domínio
real, o endereço sai de informação pública (site da clínica + nome da equipe).

**Corrigido pela migration `0194`**, já aplicada: o fallback por e-mail passou a
exigir `emailVerified` na conta que está logando. O caminho por `user_id` ficou
intacto. Aplicada sem risco de travar ninguém — só existiam 3 contas, todas do
admin, e o perfil dele casa por `user_id`.

Verificado em produção depois de aplicar: admin entra por `user_id`; conta com
e-mail não verificado não casa com perfil nenhum.

> Enquanto o catch-all apontar para `rafaelstarton@gmail.com`, a verificação de
> cada pessoa chega nessa caixa — então é o Rafael quem confirma o e-mail delas.

### Falta convidar

Os convites saem pelo app, em **Perfil → aba Organização → Convidar usuário**
(`OrganizationTab`), com os papéis `fisioterapeuta` e `estagiario`. Não dá para
disparar por fora: `POST /api/invitations` exige um JWT de admin.

Enquanto o catch-all estiver apontando para `rafaelstarton@gmail.com`, **todos os
convites chegam nessa caixa** — quem conclui o cadastro e define a senha de cada
pessoa é o Rafael. Para devolver a conta a cada um, criar a regra por pessoa
(seção acima) e reenviar o convite.

### O convite precisa apontar para o profissional (migration 0195)

Antes da `0195`, mandar os convites teria **quebrado o histórico em silêncio**.

O webhook `user.created` sempre inseria um perfil NOVO; o convite só resolvia o
papel, por e-mail. No primeiro cadastro da Amanda, o webhook criaria outro perfil
com o mesmo endereço, e `auth_resolve_perfil` casaria por `user_id` — que tem
precedência sobre o e-mail — entregando justamente o perfil vazio. Os 5.874
atendimentos dela ficariam órfãos no perfil antigo, sem nenhum aviso.

Agora o convite carrega `profile_id`. No modal, o campo **"Vincular a quem já
está na clínica"** lista quem ainda não tem conta; escolher a pessoa preenche
e-mail e papel, e o cadastro **liga** a conta ao perfil existente.

Consequência prática — e é o que você pediu: **a identidade passa a vir do link
do convite, não do e-mail**. Cada um pode se cadastrar com o e-mail que preferir,
pessoal ou `@moocafisio.com.br`, e continua caindo no próprio perfil. Trocar de
e-mail depois também deixa de ser arriscado, porque o vínculo é por `user_id`.

Casar por **nome** seria a versão insegura da mesma ideia: nome de fisioterapeuta
é público (site da clínica, registro no conselho), e qualquer um se cadastraria
como "Amanda Notoya". O token é emitido por você e não se adivinha.

## Rollback

O `UPDATE` inverte com a mesma troca ao contrário. As regras do Cloudflare são
removíveis a qualquer momento sem afetar o domínio.

## O que depende de você

- **Autorizar o MCP do Cloudflare** — hoje está `auth_required` no toolbox.
- **Os e-mails pessoais** de cada uma das 7 pessoas, que são o destino do
  encaminhamento.
- **Criar contas e digitar senhas** em qualquer serviço: é sempre você.
