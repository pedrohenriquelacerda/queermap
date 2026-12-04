# Mapa SerQueer (queermap)

Mapa de espaços de cuidado em saúde para a população LGBTQIA+ de Porto Alegre, desenvolvido com a ONG Somos na disciplina de Engenharia de Software II (UFCSPA).

## Stack

- _Front-End_: Páginas renderizadas no servidor (EJS) e JavaScript puro; interface responsiva, mobile-first.
- _Backend_: **Node.js 24** + **Express 5**.
- _Mapa_: **Leaflet** + **MapLibre**, com tiles vetoriais do OpenFreeMap (dados do OpenStreetMap, sem ícones de comércio), para o mapa.
- _Banco de Dados_: **PostgreSQL 17** (via Neon) com **ORM Prisma 7**.
- _Autenticação_: Email e senha, com hash scrypt, sessões guardadas no banco.
- _Hospedagem e CI_: Render (Docker), com deploy automático e GitHub Actions (lint, testes, migrations e verificação de segredos).
- _Segurança_: anti-robô Cloudflare Turnstile, cabeçalhos de segurança (Helmet), limite de tentativas e confirmação de e-mail por código.
- _Padrões_: arquitetura em camadas (rotas → controllers → services), validação com Zod e adaptador do Prisma para o PostgreSQL.

## Pré-requisitos

- [Node.js 24 LTS](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (aberto)
- Git

> No Windows, clone o projeto **fora do OneDrive** (ex.: `C:\dev\queermap`). A sincronização trava com a pasta `node_modules`.

## Como rodar

```bash
git clone https://github.com/pedrohenriquelacerda/queermap.git
cd queermap
cp .env.example .env      # no PowerShell: Copy-Item .env.example .env
npm install               # também gera o Prisma Client
npm run db:up             # sobe o Postgres no Docker
npm run db:migrate        # aplica as migrations
npm run db:seed           # categorias e características iniciais
npm run db:seed:exemplos  # opcional: locais fictícios + contas de teste do painel
npm run dev               # http://localhost:3000
```

### Sem Docker

Se o Docker não estiver disponível, o Prisma tem um Postgres embutido que roda em segundo plano:

```bash
npm run db:local          # no lugar de npm run db:up
```

No `.env`, troque o `DATABASE_URL` e descomente o `SHADOW_DATABASE_URL` da **Opção B** do `.env.example`, depois siga com `npm run db:migrate` e `npm run dev`. Para parar: `npm run db:local:stop`.

Ele serve para desenvolvimento, mas é uma versão simplificada do Postgres. Antes de entregar, teste também no Postgres real (Docker).

## Envios do público

Em `/enviar` qualquer pessoa sugere um local ou manda um relato (elogio, reclamação ou discriminação), sem criar conta:

1. preenche o formulário e passa pelo anti-robô (Cloudflare Turnstile);
2. recebe um código de 6 números por e-mail (válido por 15 min, até 5 tentativas);
3. confirma o código e o envio chega ao painel da ONG.

O e-mail não é guardado: só um hash (HMAC com `HASH_SECRET`) para limitar a **5 envios a cada 30 dias**. A exceção é quando a pessoa pede contato da ONG. Textos com link, ofensas ou spam são **sinalizados** para a ONG, nunca bloqueados.

O endereço IP é usado de forma transitória pelo limitador de requisições e pelo Cloudflare Turnstile, mas não é salvo no banco nem associado ao envio. O conteúdo enviado e os dados opcionais de contato são acessíveis somente no painel da ONG.

Em desenvolvimento não é preciso configurar nada: o Turnstile usa as chaves de teste da Cloudflare e o e-mail com o código aparece no terminal. Em produção, preencha `TURNSTILE_*`, `SMTP_*`, `EMAIL_REMETENTE` e `HASH_SECRET` (veja o `.env.example`).

## Painel da ONG

O painel fica em `/painel`. Não há cadastro público: a primeira conta é criada pelo terminal.

```bash
npm run admin:criar -- --nome "Nome da Pessoa" --email pessoa@exemplo.org
```

O comando mostra uma senha provisória; no primeiro acesso o painel pede uma senha nova. Depois disso, quem tem papel de **administração** cadastra as outras pessoas pelo próprio painel (em _Pessoas_).

**Verificação em duas etapas (2FA).** Depois da senha, o painel pede um código de 6 dígitos de um aplicativo autenticador (Google Authenticator, Authy etc.). É obrigatória: quem ainda não ativou lê um QR code e confirma o primeiro código no próximo login, e recebe 10 códigos de recuperação de uso único (guardados só como hash). Erros de código contam no mesmo bloqueio de tentativas do login. Quem administra pode redefinir a 2FA de outra conta em _Pessoas_ (fica na auditoria). O segredo de cada conta é cifrado com `TOTP_KEY` (obrigatória em produção; trocá-la invalida todas as 2FA).

Em desenvolvimento, `npm run db:seed:exemplos` cria duas contas de teste (`admin@queermap.test` e `editor@queermap.test`); as senhas estão em `prisma/seed-exemplos.js`.

No painel, **Locais** tem o cadastro completo: o endereço é buscado no OpenStreetMap (Nominatim, no máximo 1 consulta por segundo, feita pelo servidor) e o pino pode ser ajustado arrastando no mapa. Todo local nasce como **rascunho** e só aparece no site depois de **publicado**; arquivar tira do mapa sem apagar. Em **Tipos e características** (só administração) dá para criar, renomear e desativar itens; o endereço usado nos links de filtro não muda ao renomear. Em **Canais de denúncia** (só administração), a ONG pode atualizar nome, descrição, telefone e link dos canais exibidos no formulário de discriminação e no site, além de mudar sua ordem ou ocultá-los.

Segurança do painel: senhas com hash `scrypt`, sessão nova a cada login, sessão que expira após 30 min sem uso e no máximo 8 h depois do login, troca ou redefinição de senha encerra as outras sessões da conta, bloqueio após 5 tentativas erradas (15 min), envios de formulário aceitos só a partir do próprio site (proteção CSRF pelo cabeçalho `Origin`), páginas sem cache e fora dos buscadores, e registro de cada ação na auditoria.

## Caixa de entrada da ONG

Em `/painel/envios`, Administração e Edição consultam sugestões e relatos, filtram
por tipo e situação e navegam em páginas de 50 itens. O indicador do início leva
à lista de envios novos. Ao abrir o detalhe no painel, a primeira leitura é
registrada automaticamente; abrir novamente preserva a data.

O detalhe permite alterar situação e salvar anotações internas. Envios sinalizados
mostram o motivo do filtro na lista e no detalhe. O e-mail da pessoa só aparece
quando `desejaContato` está ativo. O contato de um serviço sugerido é um dado separado.

Uma sugestão pode abrir o cadastro de local pré-preenchido. A ONG revisa endereço,
contato e coordenadas e salva como rascunho; a publicação continua manual. Abrir
esse formulário não cria um local nem muda a situação da sugestão.

### Base técnica dos envios

As rotas usam a sessão e a proteção de origem do painel. Para respostas JSON,
envie `Accept: application/json` (consultas JSON não marcam leitura).

| Método e caminho                   | Comportamento                                                     |
| ---------------------------------- | ----------------------------------------------------------------- |
| `GET /painel/envios`               | Lista paginada; aceita `tipo`, `status` e `pagina`                |
| `GET /painel/envios/:id`           | Detalhe HTML com leitura automática, ou consulta JSON             |
| `POST /painel/envios/:id/ler`      | Registra a primeira leitura explicitamente                        |
| `POST /painel/envios/:id/situacao` | Recebe `status`: `NOVO`, `EM_ANALISE`, `RESOLVIDO` ou `ARQUIVADO` |
| `POST /painel/envios/:id/notas`    | Recebe `notasInternas` (até 5.000 caracteres; vazio limpa)        |

Para salvar notas, envie também `versaoNotas`, retornado no detalhe JSON ou
incluído no formulário HTML. Uma versão antiga retorna `409`, mantém o texto
digitado e mostra as notas atuais para comparação antes de salvar novamente.
Para alterar a situação, envie também `versaoSituacao`, obtido no detalhe ou no
formulário. Uma versão desatualizada retorna `409`, mostra a situação atual e
preserva a escolha enviada para revisão antes de tentar novamente.
Notas aceitam até 5.000 caracteres, inclusive acentos e emojis; somente essa rota
tem limite de corpo de 64 KB. IDs de envios aceitam inteiros de 1 a 2147483647.
`HEAD /painel/envios/:id` só verifica a existência do envio, sem marcar leitura.

Qualquer situação pode mudar para outra. Resolver grava `resolvidoEm`; sair de
`RESOLVIDO` limpa essa data. Repetir a mesma situação ou leitura preserva a data e
não cria auditoria duplicada. Cada alteração efetiva de leitura, situação ou notas
grava auditoria na mesma transação; notas e relatos não são copiados para o log.
Conflitos concorrentes respondem `409`, para atualizar e tentar novamente.
Sem login, as rotas redirecionam para a entrada. IDs inexistentes retornam `404`;
dados inválidos, `400`. O schema existente é reutilizado, sem nova migration.

## Scripts

| Comando                    | O que faz                                                                |
| -------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`              | Servidor com recarga automática ao salvar                                |
| `npm start`                | Servidor sem recarga (produção)                                          |
| `npm test`                 | Roda os testes (não precisa do banco)                                    |
| `npm run smoke`            | Smoke test no site já rodando (`-- --url=https://...` para produção)     |
| `npm run lint`             | Verifica o código com ESLint                                             |
| `npm run format`           | Formata o código com Prettier                                            |
| `npm run db:up`            | Sobe o Postgres no Docker                                                |
| `npm run db:down`          | Para o Postgres (os dados ficam salvos no volume)                        |
| `npm run db:local`         | Sobe o Postgres embutido do Prisma (sem Docker)                          |
| `npm run db:local:stop`    | Para o Postgres embutido                                                 |
| `npm run db:migrate`       | Cria/aplica migrations depois de alterar o schema                        |
| `npm run db:seed`          | Insere categorias e características (pode repetir)                       |
| `npm run db:seed:exemplos` | Insere locais fictícios de teste (`-- --remover` apaga)                  |
| `npm run admin:criar`      | Cria uma conta do painel (veja acima)                                    |
| `npm run db:deploy`        | Aplica migrations existentes (produção)                                  |
| `npm run db:studio`        | Abre o Prisma Studio para ver e editar os dados                          |
| `npm run limpar:dados`     | Apaga códigos e registros de limite vencidos (o servidor já faz sozinho) |
| `npm run teste:carga`      | Teste de carga (veja docs/TESTE-DE-CARGA.md)                             |
| `npm run teste:sobrecarga` | Teste de sobrecarga, de 10 a 400 conexões                                |

### Verificações automáticas

- **Pre-commit** (husky + lint-staged, ativado pelo `npm install`): a cada `git commit`, formata com Prettier os arquivos do commit, roda o ESLint nos `.js`, valida o `schema.prisma` se ele mudou e roda os testes. Se algo falhar, o commit não é feito. Em emergência, `git commit --no-verify` pula as verificações, mas o CI vai pegar o problema.
- **CI** (GitHub Actions, a cada push e PR): as mesmas verificações no projeto inteiro, mais as migrations num Postgres vazio e o gitleaks (segredos expostos).

## Ambiente de demonstração

O servidor roda em Docker no Render e o banco no Neon, ambos no plano gratuito. Cada merge na `main` publica a nova versão, e as migrations são aplicadas automaticamente antes do servidor subir.

- `Dockerfile`: imagem do servidor (Node 24). Ao iniciar, roda `npm run db:deploy && npm start`.
- `render.yaml`: configuração do serviço no Render (Blueprint). Os segredos ficam só no painel do Render.
- O passo a passo da publicação, as variáveis de produção e o checklist de testes ficam num guia interno da equipe, fora do repositório.

Para testar a imagem localmente: `wsl docker build -t queermap .` (ou `docker build -t queermap .` com o Docker Desktop).

No banco de demonstração, use `npm run db:seed:exemplos -- --sem-contas`: sem essa opção, o seed cria as contas de teste, cujas senhas estão neste repositório.

## Mais documentação

- [docs/PRIVACIDADE.md](docs/PRIVACIDADE.md): revisão de privacidade, mapa dos dados e prazos de guarda propostos.
- [docs/TESTE-DE-CARGA.md](docs/TESTE-DE-CARGA.md): como rodar o teste de carga e os resultados.

## Estrutura

```
prisma/
  schema.prisma        # modelos do banco
  migrations/          # histórico de alterações do banco (versionado)
src/
  server.js            # inicia o servidor HTTP
  app.js               # monta o Express (middlewares, rotas, views)
  config/env.js        # leitura e validação das variáveis de ambiente
  db/prisma.js         # conexão com o banco (Prisma Client)
  routes/              # definição das URLs
  controllers/         # lógica de cada rota
  middlewares/         # 404, tratamento de erros etc.
  views/               # templates EJS (partials/ = cabeçalho e rodapé)
  public/              # CSS (base.css = tokens e componentes; mapa.css), JS do navegador
  generated/           # Prisma Client gerado (não versionado)
test/                  # testes automatizados
```

## Banco de dados

Para mudar o banco, edite `prisma/schema.prisma` e rode `npm run db:migrate`. O comando pede um nome para a migration (ex.: `cria-tabela-locais`) e gera o SQL em `prisma/migrations/`. **Sempre faça commit das migrations.**

Ao puxar alterações de colegas que incluam migrations novas, rode `npm run db:migrate` de novo.

Para apagar tudo e recomeçar do zero: `npx prisma migrate reset` (roda o seed no final).

### Modelo de dados

- **Local**: serviço no mapa, com uma **Categoria** (ambulatório trans, ONG, saúde sexual, abrigo, casa de acolhimento) e várias **Características** ("respeita o nome social", "oferece PrEP"...). Só aparece no mapa com `publicado = true`; exclusão é lógica (`arquivadoEm`).
- **Envio**: sugestão de local ou relato (elogio, reclamação, discriminação) enviado pelo público. Vai só para o painel. O e-mail só é salvo se a pessoa pedir contato.
- **VerificacaoEmail** / **RegistroEnvio**: código de confirmação e limite de envios por pessoa, guardando apenas o hash do e-mail. Uma rotina (ao iniciar o servidor, a cada 6 h, ou `npm run limpar:dados`) apaga os códigos vencidos e os registros com mais de 30 dias. O registro do limite tem id aleatório e só a data, sem ligação com os envios.
- **Admin** / **LogAuditoria**: pessoas da ONG com acesso ao painel e registro de cada ação feita nele.

## Observações

- O `.env` nunca vai para o git. Variáveis novas devem ser adicionadas também ao `.env.example`.
- O Prisma 7 gera o client em TypeScript (`src/generated/prisma`). O Node 24 executa esses arquivos direto, sem etapa de build.
- O Leaflet é servido pelo próprio servidor (`/vendor/leaflet`), sem CDN, por causa da política de segurança de conteúdo (CSP).
- O MapLibre também é servido localmente (`/vendor/maplibre`) e só é baixado quando um mapa é aberto. O estilo do mapa é o `liberty`, do OpenFreeMap, que é colorido. As camadas de comércios (`poi`) são escondidas quando o estilo carrega, e por isso nenhum ícone comercial aparece. Sem WebGL, o mapa cai para os tiles raster do OpenStreetMap (que mostram comércios). O código fica em `src/public/js/mapa-base.js`.
- Cada categoria tem uma cor lisa ou uma bandeira do orgulho no pino e nos filtros, escolhida em _Tipos e características_ do painel, ao editar ou ao criar o tipo ("Cor ou bandeira no mapa": 25 cores lisas, com as 3 da ONG Somos, e 16 bandeiras). As opções ficam em `CORES`, em `src/controllers/painel/classificacaoController.js`, e cada uma precisa de uma classe `.marcador--<valor>` no topo de `src/public/css/mapa.css` (um teste confere).
- Tela inicial: no computador, busca e filtros ficam na lateral; no celular, a busca fica sempre no topo e os filtros abrem numa folha pelo botão "Filtros", e um botão flutuante alterna entre Mapa e Lista. As características que viram atalhos (chips) em "Mais procuradas" são escolhidas em `CARACTERISTICAS_EM_DESTAQUE`, em `src/controllers/homeController.js`. Tipos sem locais aparecem desabilitados. "Perto de mim" (ou um endereço digitado) ordena a lista do mais perto ao mais longe; a posição fica só no navegador.
- Visual: cores, espaços e fontes ficam em variáveis no topo de `src/public/css/base.css`. Em desenvolvimento, `/dev/componentes` mostra todos os componentes.
- `GET /health` verifica se o servidor e o banco estão respondendo.
- A página inicial já vem com a lista de locais pronta do servidor (funciona sem JavaScript); o `mapa.js` só filtra e desenha os marcadores. Os filtros ficam na URL, então dá para compartilhar um link como `/?car=oferece-prep`.
- Cada local publicado tem sua página em `/locais/<slug>`.
- Sem a localização da pessoa, o mapa mostra todos os locais publicados. Ao abrir, ele pede a localização ao navegador e, se receber, mostra a pessoa junto com os 3 locais mais próximos, em qualquer cidade. A posição nunca sai do navegador. Sem permissão, aparece um campo de endereço que usa `POST /buscar-endereco` (Nominatim, só no RS, 20 buscas a cada 15 min por IP). O GPS só funciona em `localhost` ou HTTPS.
- Os locais de exemplo começam com "[Exemplo]" e não podem ser inseridos com `NODE_ENV=production`.
