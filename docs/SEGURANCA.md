# Segurança no código

Onde fica cada proteção. Valores de produção e segredos nunca vão para o repositório; ficam só no painel da hospedagem.

## Navegador

- **CSP** (`app.js`, com helmet): scripts só do próprio site e dos domínios já liberados. Por isso não existe `<script>` com código nem `on...=` no HTML: todo JS fica em `src/public/js/` e entra pela variável `scripts` do `res.render`.
- **Sem CDN**: Leaflet, MapLibre e fontes são servidos em `/vendor/...`.
- **HTML escapado**: nas views, `<%= %>`; `<%- %>` só para `include` e HTML gerado pelo servidor. No navegador, `textContent`, nunca `innerHTML` com dados. Texto editado no painel passa por `utils/textoPagina.js`, que escapa tudo e só aceita links seguros.

## Pedidos que alteram dados

- **CSRF**: todo método que não é `GET`/`HEAD`/`OPTIONS` passa por `middlewares/origem.js`, que aceita só o próprio site como origem.
- **Validação**: toda entrada passa por um esquema zod (`utils/validacao.js`) antes de chegar ao banco. Ids vindos do navegador são conferidos contra a lista que foi mostrada.
- **Tamanho do corpo**: limitado em `app.js`.

## Limites de uso

Feitos com `express-rate-limit`:

- um limite geral por IP (`app.js`);
- limites por IP no envio de relatos, na confirmação do código e na busca de endereço (`routes/index.js`);
- limites no login, por IP e por IP + conta, contando só tentativas que falham, para quem erra não travar quem acerta (`routes/painel.js`).

O limite de envios por e-mail e o teto diário de e-mails de código ficam em `services/enviosService.js`.

## Login do painel

- **Senha**: hash `scrypt` (`utils/senha.js`). Quando a conta não existe, o código calcula um hash fictício, para o tempo de resposta não revelar quais e-mails têm conta.
- **Duas etapas**: TOTP obrigatório (`utils/totp.js`, `controllers/painel/doisFatoresController.js`). O segredo fica cifrado com uma chave do servidor, e um mesmo código não vale duas vezes. Os códigos de recuperação são de uso único e guardados só como hash.
- **Sessão** (`app.js`, `middlewares/auth.js`): cookie `httpOnly` e `sameSite`, sessão nova a cada login, expira sem uso e tem duração máxima. Trocar a senha invalida as outras sessões da conta, e uma conta desativada perde o acesso na hora.
- **Papéis**: `exigirLogin` e `exigirPapelAdmin`, em `middlewares/auth.js`. Rotas só de administração recebem `exigirPapelAdmin` no `routes/painel.js`.
- **Redirecionamento**: `destinoSeguro` só aceita caminhos do próprio painel.
- **Páginas do painel**: sem cache e fora dos buscadores.

## Erros

`middlewares/errorHandler.js` mostra a página de erro do site e esconde detalhes de erros 500. Erros esperados são `Object.assign(new Error('mensagem para a pessoa'), { status })`.

## Verificações automáticas

O pre-commit roda Prettier, ESLint e os testes. O CI repete tudo e roda também `npm audit` e o gitleaks, que procura segredos em cada push.
