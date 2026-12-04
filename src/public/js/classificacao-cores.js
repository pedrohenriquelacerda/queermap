// Troca o seletor de cor de cada tipo por uma lista com a bolinha de cada cor, e liga o pop-up de cores salvas.

const SALVAS = 'Cores salvas';
const dialogo = document.getElementById('dialogo-cor');
const lista = document.getElementById('lista-cores');
const seletores = [...document.querySelectorAll('select[name=icone]')];
const salvas = new Map(
  JSON.parse(document.getElementById('cores-salvas')?.textContent ?? '[]').map((c) => [
    `hex-${c.hex}`,
    c,
  ]),
);
let origem = null;

const folha = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha];

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto) el.textContent = texto;
  return el;
}

function bolinha(valor) {
  const el = criar('span', `bolinha marcador--${valor}`);
  el.setAttribute('aria-hidden', 'true');
  return el;
}

if (dialogo && lista) {
  for (const seletor of seletores) {
    const previaAntiga = seletor.previousElementSibling;
    if (previaAntiga?.classList.contains('bolinha')) previaAntiga.hidden = true;

    const botao = criar('button', 'escolher-cor');
    botao.type = 'button';
    botao.setAttribute('aria-haspopup', 'listbox');
    const previa = bolinha('');
    const texto = criar('span', 'escolher-cor__texto');
    botao.append(previa, texto, criar('span', 'escolher-cor__seta', '▾'));
    seletor.hidden = true;
    seletor.after(botao);
    seletor.botao = botao;

    seletor.atualizar = () => {
      previa.className = `bolinha marcador--${seletor.value}`;
      texto.textContent = seletor.selectedOptions[0]?.textContent ?? '';
      botao.setAttribute('aria-label', `Cor ou bandeira no mapa: ${texto.textContent}`);
    };
    seletor.atualizar();

    botao.addEventListener('click', () => abrirLista(seletor));
  }

  function abrirLista(seletor) {
    origem = seletor;
    lista.replaceChildren();

    const acao = criar('button', 'lista-cores__acao', '+ Criar ou remover cores…');
    acao.type = 'button';
    acao.addEventListener('click', () => {
      lista.hidePopover();
      abrirDialogo();
    });
    lista.append(acao, criar('hr', 'lista-cores__separador'));

    for (const grupo of seletor.querySelectorAll('optgroup')) {
      if (!grupo.children.length) continue;
      lista.append(criar('div', 'lista-cores__grupo', grupo.label));
      for (const opcao of grupo.children) {
        const item = criar('button', 'lista-cores__item');
        item.type = 'button';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(opcao.value === seletor.value));
        item.append(bolinha(opcao.value), criar('span', '', opcao.textContent));
        item.addEventListener('click', () => {
          seletor.value = opcao.value;
          seletor.atualizar();
          lista.hidePopover();
          seletor.botao.focus();
        });
        lista.append(item);
      }
    }

    const area = seletor.botao.getBoundingClientRect();
    lista.style.left = `${area.left}px`;
    lista.style.minWidth = `${area.width}px`;
    lista.showPopover();
    const abaixo = window.innerHeight - area.bottom;
    lista.style.top =
      abaixo >= lista.offsetHeight + 8 || abaixo >= area.top
        ? `${area.bottom + 4}px`
        : `${Math.max(8, area.top - lista.offsetHeight - 4)}px`;
    (lista.querySelector('[aria-selected="true"]') ?? acao).focus();
  }

  lista.addEventListener('keydown', (evento) => {
    const itens = [...lista.querySelectorAll('button')];
    const atual = itens.indexOf(document.activeElement);
    if (evento.key === 'ArrowDown') itens[Math.min(atual + 1, itens.length - 1)].focus();
    else if (evento.key === 'ArrowUp') itens[Math.max(atual - 1, 0)].focus();
    else return;
    evento.preventDefault();
  });
  window.addEventListener('resize', () => lista.hidePopover());
  window.addEventListener('scroll', () => lista.hidePopover(), { passive: true });

  const listaSalvas = dialogo.querySelector('[data-lista-salvas]');
  const semSalvas = dialogo.querySelector('[data-sem-salvas]');

  function mostrarSalvas() {
    listaSalvas.replaceChildren(
      ...[...salvas.entries()].map(([valor, cor]) => {
        const remover = criar('button', 'cores-salvas__remover', '×');
        remover.type = 'button';
        remover.title = `Remover a cor ${cor.nome}`;
        remover.setAttribute('aria-label', remover.title);
        remover.addEventListener('click', () => removerCor(cor, valor));
        const item = criar('li');
        item.append(bolinha(valor), criar('span', 'cores-salvas__nome', cor.nome), remover);
        return item;
      }),
    );
    semSalvas.hidden = salvas.size > 0;
  }

  function abrirDialogo() {
    mostrarSalvas();
    dialogo.showModal();
    nome.focus();
  }

  async function removerCor(cor, valor) {
    const pergunta = `Remover a cor “${cor.nome}” das opções? Os tipos que já a usam continuam com ela.`;
    if (!confirm(pergunta)) return;
    try {
      await enviar(`/painel/classificacao/cores/${cor.id}/excluir`, new URLSearchParams());
      salvas.delete(valor);
      for (const seletor of seletores) {
        const opcao = [...seletor.options].find((o) => o.value === valor);
        if (opcao && !opcao.selected) opcao.remove();
      }
      mostrarSalvas();
      status.textContent = `Cor “${cor.nome}” removida das opções.`;
    } catch (falha) {
      alert(falha.message);
    }
  }

  const formNova = dialogo.querySelector('[data-nova-cor]');
  const entrada = dialogo.querySelector('input[type=color]');
  const nome = dialogo.querySelector('#nova-cor-nome');
  const previaNova = dialogo.querySelector('[data-previa-cor]');
  const erro = dialogo.querySelector('[data-erro-cor]');
  const status = dialogo.querySelector('[data-status-cor]');

  const mostrar = () => {
    previaNova.style.background = entrada.value;
    for (const botao of dialogo.querySelectorAll('[data-cor]')) {
      botao.setAttribute('aria-pressed', String(botao.dataset.cor === entrada.value));
    }
  };
  const avisar = (mensagem) => {
    erro.textContent = mensagem;
    erro.hidden = !mensagem;
    status.textContent = '';
  };

  for (const botao of dialogo.querySelectorAll('[data-cor]')) {
    botao.addEventListener('click', () => {
      if (!nome.value || nome.dataset.sugerido === nome.value) {
        nome.value = botao.dataset.nome;
        nome.dataset.sugerido = botao.dataset.nome;
      }
      entrada.value = botao.dataset.cor;
      mostrar();
    });
  }
  entrada.addEventListener('input', mostrar);

  formNova.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    avisar('');
    try {
      const { cor } = await enviar(formNova.action, new URLSearchParams(new FormData(formNova)));
      const valor = `hex-${cor.hex}`;
      folha.insertRule(
        `.marcador--${valor} { --cor-marcador: #${cor.hex}; --paradas-marcador: #${cor.hex}, #${cor.hex}; }`,
      );
      salvas.set(valor, cor);
      for (const seletor of seletores) adicionarOpcao(seletor, valor, cor.nome);
      if (origem) {
        origem.value = valor;
        origem.atualizar();
      }
      nome.value = '';
      delete nome.dataset.sugerido;
      mostrarSalvas();
      status.textContent = origem
        ? `Cor “${cor.nome}” salva e escolhida no tipo.`
        : `Cor “${cor.nome}” salva.`;
    } catch (falha) {
      avisar(falha.message);
    }
  });

  dialogo.querySelector('[data-fechar-dialogo]').addEventListener('click', () => dialogo.close());
  // O conteúdo ocupa todo o pop-up, então um clique no próprio <dialog> só pode ser fora dele.
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });
  dialogo.addEventListener('close', () => {
    origem?.botao.focus();
    origem = null;
    avisar('');
  });
  mostrar();
}

async function enviar(url, corpo) {
  const resposta = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: corpo,
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro ?? 'Não foi possível salvar. Tente de novo.');
  return dados;
}

function adicionarOpcao(seletor, valor, texto) {
  let grupo = [...seletor.querySelectorAll('optgroup')].find((g) => g.label === SALVAS);
  if (!grupo) {
    grupo = document.createElement('optgroup');
    grupo.label = SALVAS;
    const bandeiras = [...seletor.querySelectorAll('optgroup')].find(
      (g) => g.label === 'Bandeiras do orgulho',
    );
    seletor.insertBefore(grupo, bandeiras ?? null);
  }
  grupo.append(new Option(texto, valor));
}
