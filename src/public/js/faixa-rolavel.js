export function faixaRolavel(faixa, { roda = true, ignorar = '' } = {}) {
  const atualizarFim = () =>
    faixa.toggleAttribute(
      'data-no-fim',
      faixa.scrollLeft + faixa.clientWidth >= faixa.scrollWidth - 2,
    );
  faixa.addEventListener('scroll', atualizarFim, { passive: true });
  new ResizeObserver(atualizarFim).observe(faixa);

  if (roda) {
    faixa.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        if (faixa.scrollWidth <= faixa.clientWidth) return;
        faixa.scrollLeft += e.deltaY;
        e.preventDefault();
      },
      { passive: false },
    );
  }

  let inicio = null;
  let arrastou = false;
  faixa.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (ignorar && e.target.closest(ignorar)) return;
    inicio = { x: e.clientX, scroll: faixa.scrollLeft };
    arrastou = false;
  });
  faixa.addEventListener('pointermove', (e) => {
    if (!inicio) return;
    const dx = e.clientX - inicio.x;
    if (!arrastou && Math.abs(dx) < 5) return;
    if (!arrastou) {
      arrastou = true;
      faixa.setPointerCapture(e.pointerId);
      faixa.toggleAttribute('data-arrastando', true);
    }
    faixa.scrollLeft = inicio.scroll - dx;
  });
  const soltar = () => {
    inicio = null;
    faixa.removeAttribute('data-arrastando');
  };
  faixa.addEventListener('pointerup', soltar);
  faixa.addEventListener('pointercancel', soltar);
  faixa.addEventListener(
    'click',
    (e) => {
      if (!arrastou) return;
      arrastou = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
}
