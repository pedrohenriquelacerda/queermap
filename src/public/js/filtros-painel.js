// Envia os formulários de filtro do painel assim que mudam, sem botão de aplicar.
const CHAVE = `filtros-aberto:${location.pathname}`;

function lembrar(acao) {
  try {
    return acao(sessionStorage);
  } catch {
    return null;
  }
}

// Se a mudança veio de dentro do botão "Filtros", ele reabre depois do recarregamento.
const painel = document.querySelector('[data-filtros-painel]');
if (painel && lembrar((s) => s.getItem(CHAVE))) painel.open = true;
lembrar((s) => s.removeItem(CHAVE));

for (const form of document.querySelectorAll('form[data-envio-automatico]')) {
  form.querySelector('[data-aplicar]').hidden = true;
  form.addEventListener('change', (evento) => {
    if (evento.target.closest('[data-filtros-painel]')) lembrar((s) => s.setItem(CHAVE, '1'));
    form.requestSubmit();
  });
}
