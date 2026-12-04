# Instruções para agentes de código

Mapa SerQueer: mapa de espaços de cuidado em saúde para a população LGBTQIA+ do Rio Grande do Sul, validados pela ONG Somos (Comunicação, Saúde e Sexualidade), com um painel para a equipe da ONG moderar envios e manter os locais. Projeto da ONG Somos com a UFCSPA. Leia o [README](README.md) para a visão geral; este arquivo traz os padrões que toda mudança precisa seguir.

## Comandos

```bash
npm run dev            # servidor em http://localhost:3000
npm test               # testes (não usam banco real)
npm run lint           # ESLint
npm run format         # Prettier
npm run db:up          # Postgres local no Docker
npm run db:migrate     # cria/aplica migration depois de mudar o schema
npm run db:seed        # tipos de serviço e características
npm run db:seed:exemplos  # locais fictícios e contas de teste (só desenvolvimento)
npm run smoke          # smoke test num servidor já rodando (--url=... para outro endereço)
npm run teste:carga    # teste de carga (sobe o próprio servidor; precisa do banco)
```

Antes de dar uma tarefa por concluída, rode `npm test` e `npm run lint`.

## Regras que não se quebram

- **Migrations aplicadas nunca são editadas**, nem só os comentários: o Prisma confere o checksum e o deploy falha. Para mudar o banco, edite o `prisma/schema.prisma` e rode `npm run db:migrate`, que gera uma migration nova.
- **Nada pessoal no log**: nem e-mail, nem código de confirmação, nem texto de relato, nem query string, nem endereço do banco. Em erro, registre só o código ou o tipo (`erro.code ?? erro.name`); o `errorHandler` já faz isso para erros não tratados.
- **Nenhum segredo no repositório**, nem documento de operação com detalhes de produção. Valores de produção ficam só no painel da hospedagem; o `.env` é ignorado e o gitleaks confere cada push.
- **Dados do público são mínimos**: o e-mail de quem envia é guardado só como hash (HMAC, `utils/hash.js`), a não ser que a pessoa peça contato; o IP nunca é gravado; a posição do GPS nunca sai do navegador. Qualquer dado novo precisa estar de acordo com a página de Privacidade e com `docs/PRIVACIDADE.md`.
- **Toda entrada é validada com zod** (`utils/validacao.js`) antes de chegar ao banco; ids vindos do navegador são conferidos contra a lista mostrada.
- **HTML sempre escapado**: nas views use `<%= %>`; `<%- %>` só para `include` e HTML gerado pelo próprio servidor. No navegador, monte elementos com `textContent`, nunca `innerHTML` com dados.
- **Nada inline que a CSP bloqueie**: sem `<script>` com código, sem `on...=` no HTML. Scripts ficam em `src/public/js/` e entram pela variável `scripts` do `res.render`.
- **Sem CDN**: bibliotecas do navegador (Leaflet, MapLibre) e fontes são servidas pelo próprio site (`/vendor/...`). Domínios externos só os já liberados na CSP do `app.js` (OpenFreeMap, OpenStreetMap, Cloudflare Turnstile).
- **Todo POST passa pela verificação de Origin** (CSRF, `middlewares/origem.js`). Toda ação do painel que altera dados é registrada no histórico com `auditoria.registrar`, com um rótulo legível em `utils/formatadores.js`.

## Estrutura

```
prisma/schema.prisma, migrations/   banco (modelos e histórico)
src/server.js                       sobe o servidor e as rotinas diárias
src/app.js                          Express: segurança, estáticos, sessão, rotas
src/config/env.js                   variáveis de ambiente (obrigatórias em produção)
src/routes/                         index.js (site público) e painel.js (painel)
src/controllers/                    um por área; painel/ para o painel
src/services/                       acesso ao banco e regras de negócio
src/middlewares/                    auth, origem (CSRF), flash, 404, erros
src/utils/                          validação, hash, senha, TOTP, slug, formatadores
src/views/                          EJS; partials/ com cabeçalho, rodapé e componentes
src/public/css, js                  estilos e JS do navegador (módulos ES)
scripts/                            admin:criar, limpeza, carga, smoke
test/                               testes; helpers/ com mockPrisma e login
```

## Código

- **Português** em nomes de variáveis, funções, arquivos, rotas, mensagens e textos da interface; camelCase no código, snake_case no banco (`@map`/`@@map`). Módulos ES (`import`/`export`), Node 24.
- **Camadas**: `routes/` → `controllers/` → `services/` → Prisma. O controller valida a entrada e decide a resposta; o service fala com o banco e guarda a regra.
- **Comentários**: uma frase só, e só quando explicam o porquê (uma regra, um limite, uma decisão). Não descreva o que o código já diz. Nas views, `<%# %>`, nunca `<!-- -->` (vai para o navegador).
- **Formatação** do Prettier (aspas simples, 100 colunas); o pre-commit formata e roda lint e testes.
- Rotas que respondem a formulário e a `fetch` usam o padrão `querJson(req)`: JSON para o JavaScript, redirect com `req.flash(tipo, texto)` sem ele.
- Erros esperados viram `Object.assign(new Error('mensagem para a pessoa'), { status })`; o `errorHandler` mostra a página de erro do site e esconde detalhes de erros 500.
- **Conflitos de edição**: registros editados por várias pessoas (envios) levam uma versão no formulário e são gravados em transação `Serializable`; versão antiga responde 409 sem perder o que foi digitado.
- **Slugs** (`utils/slug.js`) identificam locais, tipos, características e canais nas URLs e nos filtros; não mudam quando o nome muda.
- **A página funciona sem JavaScript**; o JS melhora a experiência (aplicar filtros sozinho, salvar sem recarregar), mas sempre há um botão ou formulário de reserva.

## Regras de negócio

- **Papéis**: `EDITOR` cadastra locais e modera envios; `ADMIN` também gerencia pessoas, tipos e características, páginas do site (canais, Sobre e Privacidade), histórico e exclusões (`exigirPapelAdmin`).
- **Páginas Sobre e Privacidade**: o texto fica no banco (tabela `pagina`) e é editado no painel, num formato simples convertido por `utils/textoPagina.js`, que escapa tudo e só aceita links http(s), `mailto:`, `tel:` e do próprio site. Mudou o tratamento de dados? Atualize o texto da Privacidade no painel e o `docs/PRIVACIDADE.md`.
- **Acesso ao painel**: sem cadastro público; contas criadas por um admin ou por `npm run admin:criar`, com senha provisória que vale 48 h e precisa ser trocada no primeiro acesso; verificação em duas etapas (TOTP) obrigatória; sessão expira após 30 min sem uso e no máximo 8 h. Só contas que ainda não fizeram o primeiro acesso (senha provisória e nada no histórico) podem ser excluídas; as demais são desativadas, para o histórico não perder a autoria.
- **Locais**: rascunho → publicado → arquivado; só publicados aparecem no site. Coordenadas precisam estar no RS.
- **Envios do público** (sugestão de local, elogio, reclamação, discriminação): confirmados por código no e-mail; situações Novo → Em análise → Resolvido / Arquivado. Relatos de discriminação mostram os canais oficiais de denúncia.
- **Limites**: 5 envios por e-mail a cada 30 dias; 200 e-mails de código por dia no site todo; limites por IP no envio, na busca de endereço (o Nominatim aceita 1 consulta por segundo) e no login (por IP + conta, para quem erra não travar quem acerta).
- **Rotinas diárias** (`services/limpezaService.js`, `services/rotinasService.js`): limpeza dos dados vencidos e resumo de envios para as contas de administração, sem conteúdo dos relatos, no máximo um por dia.

## Identidade visual (manual da ONG Somos, 2023)

O site segue o manual de identidade visual da Somos. O essencial:

- **Paleta expandida**: roxo `#7d4b9b`, magenta `#e83089`, turquesa `#55c3d2`, laranja `#f5783c`, amarelo `#fcc46c`, coral `#f05a64`, vermelho `#e72a51`, vermelho-rosado `#e94456`, framboesa `#e94175`, pink `#ea5297`, rosa `#f296a7`, salmão `#f5aca5`, terracota `#ee7358` e cinza `#f0f0f0`. No CSS são os tokens `--somos-*`; as cores do site (`--cor-primaria`, `--cor-destaque`, `--cor-apoio`) são o roxo, o rosa e o turquesa da ONG. O manual trata a mistura dessas cores como expansão da paleta, não como paleta secundária.
- **Contraste**: quase todas as cores da paleta ficam abaixo de 4,5:1 sobre branco. Para texto pequeno, use só `--cor-primaria`, `--cor-texto`, `--cor-suave` e as versões `-escura`; as cores vivas são para fundos, detalhes, ilustrações e marcadores.
- **Tipografia**: o manual usa a fonte Como (humanista, cantos arredondados). O site usa a **Atkinson Hyperlegible**, gratuita e feita para leitura acessível; não troque sem decisão da equipe.
- **Grade e "minhoquinhas"**: a marca é montada numa grade de círculos; as curvas ("minhoquinhas") e os círculos são separados, com pontas arredondadas, representando partes que formam um todo. Elementos decorativos podem usar essas formas, sempre com pontas arredondadas e cores da paleta.
- **Uso da marca da Somos**:
  - pode: aplicar uma cor da paleta expandida na marca; usar a versão horizontal quando houver pouco espaço vertical; usar a marca colorida ou branca em fundo escuro e branca ou preta em fundo colorido; usar o lettering "Comunicação, Saúde e Sexualidade" alinhado como no manual;
  - não pode: sair da grade de construção, distorcer ou rotacionar a marca, usar mais de uma cor na marca, mudar a espessura das curvas.
- **Formas e botões, como no site da Somos**: cantos retos em botões, campos, cartões e etiquetas (tokens `--raio*` = 0); só pinos e bolinhas são redondos. O botão principal é roxo e fica grafite (`--cor-grafite`) ao passar o mouse; o menu do site fica em maiúsculas no computador.
- **Cor da marca da Somos** (coral, tokens `--cor-logo*`): destaca os títulos de coluna das tabelas; a marca da Somos (`/img/somos.png`) aparece no rodapé, com link para o site da ONG.
- **Tom**: leve, acolhedor e acessível ("a gente se ajuda, a gente não se solta").
- O manual e os arquivos da marca ficam com a equipe, fora do repositório. A marca do site (`partials/logo.ejs`) é a do Mapa SerQueer, um pino com coração.

## Interface

- **Cores, espaçamentos e tamanhos só por tokens** de `src/public/css/base.css` (`--cor-*`, `--somos-*`, `--esp-*`, `--texto-*`, `--titulo-*`, `--raio*`, `--sombra*`). Para mudar a identidade visual, mude os tokens.
- **CSS por área**: `base.css` (site e componentes), `mapa.css` (mapa, marcadores e página do local), `painel.css` (painel).
- **Componentes existentes antes de criar novos**: `.cartao`, `.botao` (`--secundario`, `--fantasma`, `--pequeno`, `--perigo`), `.botao-link`, `.etiqueta` (`--destaque`, `--aviso`, `--sucesso`, `--neutra`, `--erro`), `.alerta` (`--aviso`, `--sucesso`, `--erro`), `.tabela`/`.tabela-rolagem`, `.seletor`, `.acoes`, `.estado-vazio`, `partials/campo` (campo de formulário com rótulo, ajuda e erro) e `partials/opcoes`.
- **Views**: toda página começa com `include('partials/head')` e termina com `include('partials/foot')`; o `res.render` passa `title` e, quando fizer sentido, `descricao`, `usaMapa` ou `usaLeaflet` e `scripts`. As rotas do painel definem `painel` sozinhas. Funções de apresentação (datas, endereço, links) ficam em `fmt` (`utils/formatadores.js`).
- **Marcadores do mapa**: cada tipo de serviço usa uma cor da ONG, uma cor salva pela equipe (`hex-xxxxxx`) ou uma bandeira do orgulho, e o pino mostra só essa cor ou bandeira. A lista de cores fica em `controllers/painel/classificacaoController.js` e cada chave fixa precisa de uma classe `.marcador--<chave>` no `mapa.css`.
- **Mapa base**: estilo "liberty" do OpenFreeMap sem comércios, ruas neutras e nomes em português (`js/mapa-base.js`). Sem localização, o mapa mostra todos os locais; com localização (GPS ou endereço digitado), a pessoa e os locais num raio de 30 km, ou só o mais próximo se não houver nenhum.
- **Padrões do painel**:
  - filtros se aplicam ao mudar, sem botão "Aplicar" (`data-envio-automatico` + `js/filtros-painel.js`); filtros secundários ficam atrás do botão "Filtros";
  - o botão de criar ("Novo local", "Novo canal") fica na ponta direita, com a busca ou o seletor à esquerda (`.barra-registro`);
  - cada situação tem sempre a mesma cor de etiqueta; as ações oferecidas dependem da situação atual;
  - lista vazia explica o motivo; pop-ups usam `<dialog>`, centralizados, fecham com clique fora e Esc.
- **Acessibilidade**: todo campo com `<label>`, alvos de toque de pelo menos 2,75rem, informação nunca só por cor, foco visível, `aria-*` onde o HTML não basta, respeito a `prefers-reduced-motion`.
- **Celular primeiro**: confira toda tela a 360px; faixas largas rolam de lado (`js/faixa-rolavel.js`).
- **Textos**: curtos, diretos e em português; mensagens de erro dizem o que fazer; linguagem inclusiva e acolhedora.

## Testes

- `node:test` + `supertest`. **Nenhum teste usa banco real**: simule o Prisma com `mockPrisma` (`test/helpers/mockPrisma.js`) e use `test/helpers/painel.js` para criar contas e fazer login. A exceção é `exclusao-postgres.test.js`, que só roda com um banco isolado indicado em variável própria.
- Toda funcionalidade nova ou correção vem com teste: o caminho certo, a validação que recusa e, quando houver, a regra de privacidade (o dado sensível não aparece na resposta nem no log).
- Mudou o schema ou uma consulta? Os mocks dos testes que passam pelo código alterado precisam acompanhar.
- O smoke test e o teste de carga não fazem parte do `npm test`: rodam contra um servidor no ar.

## Git

- Branch por tarefa (`feat/...`, `fix/...`); nunca commit direto na `main`.
- Mensagens no formato Conventional Commits, em português: `feat(painel): ...`, `fix(privacidade): ...`, `test(painel): ...`.
- O pre-commit roda Prettier, ESLint e os testes; não pule com `--no-verify`. O CI repete tudo, aplica as migrations num Postgres vazio, roda o `npm audit` e o gitleaks.
- Planilhas e documentos internos (custos, guia de deploy) ficam no Drive da equipe, não no repositório.
