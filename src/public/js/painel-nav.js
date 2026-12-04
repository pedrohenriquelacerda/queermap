import { faixaRolavel } from './faixa-rolavel.js';

const nav = document.querySelector('.nav-painel');
if (nav) {
  faixaRolavel(nav);
  nav
    .querySelector('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

for (const tabela of document.querySelectorAll('.tabela-rolagem')) {
  faixaRolavel(tabela, {
    roda: false,
    ignorar: 'input, select, textarea, button, label, .alca-arrasto',
  });
}
