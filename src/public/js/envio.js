const form = document.getElementById('form-envio');

if (form) {
  const blocos = form.querySelectorAll('[data-se-tipo]');
  const outroLugar = form.querySelector('[data-se-outro-lugar]');
  const outroTipo = form.querySelector('[data-se-outro-tipo]');
  const modalCanais = document.getElementById('modal-canais');

  const atualizar = () => {
    const tipo = form.elements.tipo.value;
    for (const bloco of blocos) {
      bloco.hidden = !tipo || !bloco.dataset.seTipo.split(' ').includes(tipo);
    }
    outroLugar.hidden = form.elements.localId.value !== 'outro';
    outroTipo.hidden = form.elements.categoriaSugeridaId.value !== 'outro';
  };

  form.addEventListener('change', (e) => {
    if (['tipo', 'localId', 'categoriaSugeridaId'].includes(e.target.name)) atualizar();
    if (e.target.name === 'tipo' && e.target.value === 'DISCRIMINACAO') {
      modalCanais?.showModal();
    }
  });
  for (const botao of document.querySelectorAll('[data-fechar-canais]')) {
    botao.addEventListener('click', () => modalCanais?.close());
  }
  for (const botao of document.querySelectorAll('[data-abrir-canais]')) {
    botao.addEventListener('click', () => modalCanais?.showModal());
  }
  atualizar();
}
