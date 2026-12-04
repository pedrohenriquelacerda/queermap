# Painel

Como o código do painel (`/painel`) está organizado. As rotas ficam em `routes/painel.js` e os controllers em `controllers/painel/`.

## Papéis

- `EDITOR`: locais e envios.
- `ADMIN`: também pessoas, tipos e características, páginas do site (canais de denúncia, Sobre e Privacidade), histórico e exclusões.

A rota que é só de administração recebe `exigirPapelAdmin`. O menu (`partials/topo-painel.ejs`) esconde o que a pessoa não pode usar, mas quem garante o acesso é a rota.

## Início

Mostra os números do dia a dia a todo mundo. Para administração, vira um dashboard (`inicioController.js`): visitantes por mês (contados em `middlewares/visitas.js`, sem identificar ninguém) e envios por tipo e situação, com filtros na URL.

## Padrão de uma ação

1. O controller valida a entrada com zod (`utils/validacao.js`).
2. O service grava no banco e registra a ação com `auditoria.registrar(req, acao, entidade, id, detalhes, tx)`, **na mesma transação**.
3. A ação ganha um rótulo legível em `utils/formatadores.js`, que o histórico mostra.
4. A resposta segue `querJson(req)`: JSON para o JavaScript, ou redirect com `req.flash(tipo, texto)` sem ele.

## Conflitos de edição

Registros que várias pessoas podem editar ao mesmo tempo (envios, locais, páginas do site) levam uma versão no formulário: a data da última alteração. O service grava numa transação `Serializable` e confere a versão antes. Se alguém salvou antes, a resposta é 409, e a tela mostra o valor atual sem perder o que foi digitado.

## Situações

- **Locais**: rascunho → publicado → arquivado. As ações oferecidas dependem da situação atual, e só administração apaga um local arquivado.
- **Envios**: Novo → Em análise → Resolvido / Arquivado. A primeira abertura do detalhe marca o envio como lido.
- Cada situação tem sempre a mesma cor de etiqueta.

## Contas

- Sem cadastro público: as contas são criadas por um admin no painel ou por `npm run admin:criar`, com senha provisória, que vence.
- No primeiro acesso, a pessoa troca a senha e ativa as duas etapas.
- Só uma conta que nunca foi usada pode ser excluída (`adminsService.nuncaUsada`); as demais são desativadas, para o histórico não perder a autoria. A lista separa as contas em Ativas e Desativadas.

## Páginas do site

- Os canais de denúncia são editados em tabela.
- O texto do Sobre e da Privacidade fica no banco e é editado num formato simples (títulos, listas, negrito e links), convertido por `utils/textoPagina.js`. O texto fica em cache no servidor (`services/paginasService.js`), e o cache é limpo ao salvar.

## Interface

- Os filtros se aplicam ao mudar (`data-envio-automatico` + `js/filtros-painel.js`).
- Os pop-ups usam `<dialog>`.
- As faixas largas rolam de lado (`js/faixa-rolavel.js`).
- O botão de criar fica à direita da barra (`.barra-registro`).

## Rotinas

`services/rotinasService.js` manda um resumo diário de envios às contas de administração ativas, sem o conteúdo dos relatos e no máximo uma vez por dia.
