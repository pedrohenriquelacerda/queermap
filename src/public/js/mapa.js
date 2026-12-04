// Mapa da página inicial e do local: filtra a lista que vem do servidor e desenha os marcadores.

import { adicionarMapaBase } from './mapa-base.js';
import { faixaRolavel } from './faixa-rolavel.js';

const PORTO_ALEGRE = [-30.0346, -51.2177];
const celular = window.matchMedia('(max-width: 47.99rem)');

const ZOOM_PESSOA = 15;
const ZOOM_CIDADE = 13;
// Ao localizar a pessoa, o mapa mostra os locais da região dela; sem nenhum por perto, só o mais próximo.
const RAIO_REGIAO_M = 30000;
const ICONE_LOCALIZAR =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
const AVISOS = {
  semSuporte: 'Seu navegador não informa a localização. Digite seu endereço, bairro ou cidade:',
  negada:
    'Sem acesso à sua localização. Digite seu endereço, bairro ou cidade para ver os locais perto de você:',
  bloqueada:
    'A localização está bloqueada para este site. Para liberar, toque no cadeado ao lado do endereço do site. Ou digite seu endereço:',
  indisponivel:
    'Não foi possível descobrir sua localização agora. Digite seu endereço, bairro ou cidade:',
};

const dados = document.getElementById('dados-mapa');
if (dados) iniciarExplorar(JSON.parse(dados.textContent));

const mapaLocal = document.getElementById('mapa-local');
if (mapaLocal) iniciarMapaLocal(mapaLocal);

// ─── Página inicial ─────────────────────────────────────────────────────────

function iniciarExplorar(locais) {
  const mapa = criarMapa('mapa');
  const camada = L.featureGroup().addTo(mapa);

  const marcadores = new Map();
  for (const local of locais) {
    const marcador = L.marker([local.lat, local.lng], {
      icon: icone(local.categoria.classe),
      title: local.nome,
      alt: `${local.nome} (${local.categoria.nome})`,
    }).bindPopup(() => montarPopup(local), { maxWidth: 280 });
    marcadores.set(String(local.id), marcador);
    marcador.addTo(camada);
  }

  const enquadrar = () => {
    if (camada.getLayers().length === 0) return;
    // Sem animação: em aba de fundo o navegador pausa animações e o zoom ficaria pela metade.
    mapa.fitBounds(camada.getBounds(), { padding: [40, 40], maxZoom: 15, animate: false });
  };
  enquadrar();

  // Depois que o mapa centraliza na pessoa, é essa a visão que volta ao redimensionar.
  let visaoPessoa = null;
  const visaoInicial = () => (visaoPessoa ? visaoPessoa() : enquadrar());
  const { marcarInteracao, interagiu } = reajustarAoRedimensionar(mapa, visaoInicial);

  // Os filtros são ligados logo abaixo; a posição só chega quando o navegador responde.
  let filtros = null;
  const titulo = document.getElementById('titulo-lista');
  const { buscarPerto } = configurarLocalizacao(mapa, {
    interagiu,
    aoCentralizar: (visao) => (visaoPessoa = visao),
    aoLocalizar: (posicao, origem, cidade) => {
      filtros?.definirPosicao(posicao, origem);
      if (origem === 'gps') titulo.textContent = 'Espaços de cuidado perto de você';
      else if (cidade) titulo.textContent = `Espaços de cuidado perto de ${cidade}`;
      else titulo.textContent = 'Espaços de cuidado perto do endereço informado';
    },
    maisProximos: (posicao) => {
      const porDistancia = camada
        .getLayers()
        .map((m) => m.getLatLng())
        .sort((a, b) => posicao.distanceTo(a) - posicao.distanceTo(b));
      const naRegiao = porDistancia.filter((p) => posicao.distanceTo(p) <= RAIO_REGIAO_M);
      return naRegiao.length ? naRegiao : porDistancia.slice(0, 1);
    },
  });

  const alternarModo = configurarModos();
  filtros = configurarFiltros({ locais, marcadores, camada, enquadrar });
  configurarFolhaFiltros();

  // "Perto de mim" leva ao mapa, pede a localização e ordena a lista do mais perto ao mais longe.
  const perto = document.getElementById('perto-de-mim');
  if (perto) {
    perto.hidden = false; // só funciona com JavaScript
    perto.addEventListener('click', () => {
      if (celular.matches) {
        alternarModo('mapa');
        mapa.invalidateSize();
      }
      buscarPerto();
    });
  }

  // "Ver no mapa": abre o popup do local (no celular, troca para o modo mapa antes).
  document.getElementById('lista-locais')?.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-mostrar]');
    if (!botao) return;
    const marcador = marcadores.get(botao.dataset.mostrar);
    marcarInteracao();
    if (celular.matches) {
      alternarModo('mapa');
      mapa.invalidateSize();
    }
    mapa.setView(marcador.getLatLng(), Math.max(mapa.getZoom(), 15), { animate: false });
    marcador.openPopup();
  });
}

function configurarModos() {
  const principal = document.querySelector('.explorar');
  const botoes = document.querySelectorAll('[data-ir-para]');
  const alternar = (modo) => {
    principal.dataset.modo = modo;
    for (const b of botoes) b.setAttribute('aria-pressed', String(b.dataset.irPara === modo));
  };
  for (const b of botoes) b.addEventListener('click', () => alternar(b.dataset.irPara));
  return alternar;
}

function configurarFiltros({ locais, marcadores, camada, enquadrar }) {
  const form = document.getElementById('filtros');
  if (!form) return null;
  const busca = form.elements.q;
  const itens = [...document.querySelectorAll('.cartao-local')];
  const contagem = document.getElementById('contagem');
  const numeros = document.querySelectorAll('[data-contagem-numero]');
  const rotulos = document.querySelectorAll('[data-contagem-rotulo]');
  const avisosVazio = document.querySelectorAll('[data-aviso-vazio]');
  const botoesLimpar = document.querySelectorAll('[data-limpar]');
  const atalhos = document.querySelectorAll('[data-atalho-tipo]');
  const caixaDoTipo = (slug) => form.querySelector(`input[name=tipo][value="${slug}"]`);

  const params = new URLSearchParams(location.search);
  busca.value = params.get('q') ?? '';
  for (const caixa of form.querySelectorAll('input[type=checkbox]')) {
    caixa.checked = !caixa.disabled && params.getAll(caixa.name).includes(caixa.value);
  }

  const aplicar = ({ reenquadrar = true } = {}) => {
    const termos = normalizar(busca.value).split(/\s+/).filter(Boolean);
    const tipos = marcados('tipo');
    const caracteristicas = marcados('car');

    let visiveis = 0;
    for (const item of itens) {
      const { id, tipo, car, busca: texto } = item.dataset;
      const lista = car.split(' ');
      const mostra =
        termos.every((t) => texto.includes(t)) &&
        (tipos.length === 0 || tipos.includes(tipo)) &&
        caracteristicas.every((c) => lista.includes(c));

      item.hidden = !mostra;
      const marcador = marcadores.get(id);
      if (mostra) {
        visiveis++;
        camada.addLayer(marcador);
      } else {
        camada.removeLayer(marcador);
      }
    }

    const rotulo = visiveis === 1 ? 'local' : 'locais';
    contagem.textContent = `${visiveis} ${rotulo}`;
    for (const n of numeros) n.textContent = String(visiveis);
    for (const r of rotulos) r.textContent = rotulo;
    const mensagem = mensagemVazio({ termos, tipos, caracteristicas });
    for (const aviso of avisosVazio) {
      aviso.textContent = mensagem;
      aviso.hidden = visiveis > 0;
    }
    for (const atalho of atalhos) {
      atalho.setAttribute('aria-pressed', String(tipos.includes(atalho.dataset.atalhoTipo)));
    }
    const temFiltro = termos.length > 0 || tipos.length > 0 || caracteristicas.length > 0;
    for (const botao of botoesLimpar) botao.hidden = !temFiltro;
    atualizarContador('tipo', tipos.length);
    atualizarContador(
      'car-mais',
      form.querySelectorAll('.filtros__mais input[name=car]:checked').length,
    );
    atualizarContador('total', tipos.length + caracteristicas.length);
    atualizarUrl(busca.value.trim(), tipos, caracteristicas);
    if (reenquadrar) enquadrar();
  };

  const marcados = (nome) =>
    [...form.querySelectorAll(`input[name=${nome}]:checked`)].map((c) => c.value);

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', () => aplicar());
  busca.addEventListener('input', () => aplicar({ reenquadrar: false }));
  busca.addEventListener('search', () => aplicar());
  for (const atalho of atalhos) {
    atalho.addEventListener('click', () => {
      const caixa = caixaDoTipo(atalho.dataset.atalhoTipo);
      caixa.checked = !caixa.checked;
      aplicar();
    });
  }
  const barraAtalhos = document.getElementById('atalhos-tipo');
  if (barraAtalhos) {
    barraAtalhos.hidden = false;
    faixaRolavel(barraAtalhos.querySelector('.atalhos-tipo__botoes'));
  }

  for (const botao of botoesLimpar) {
    botao.addEventListener('click', () => {
      form.reset();
      busca.value = '';
      for (const caixa of form.querySelectorAll('input[type=checkbox]')) caixa.checked = false;
      aplicar();
      if (document.querySelector('.explorar').dataset.folha !== 'aberta') busca.focus();
    });
  }

  for (const grupo of form.querySelectorAll('details')) {
    if (grupo.querySelector('input:checked')) grupo.open = true;
  }
  aplicar({ reenquadrar: params.size > 0 });

  const lista = document.getElementById('lista-locais');
  const coordenadas = new Map(locais.map((l) => [String(l.id), L.latLng(l.lat, l.lng)]));
  const status = document.getElementById('perto-status');
  const statusTexto = document.getElementById('perto-texto');

  const distanciaDo = (item) => {
    let el = item.querySelector('.cartao-local__distancia');
    if (!el) {
      el = criar('p', 'cartao-local__distancia');
      item.querySelector('.cartao-local__endereco').after(el);
    }
    return el;
  };

  return {
    definirPosicao(posicao, origem) {
      const doEndereco = origem === 'endereco';
      const porDistancia = itens
        .map((item) => ({ item, metros: posicao.distanceTo(coordenadas.get(item.dataset.id)) }))
        .sort((a, b) => a.metros - b.metros);
      lista.append(...porDistancia.map(({ item }) => item));
      for (const { item, metros } of porDistancia) {
        const referencia = doEndereco ? 'do endereço informado' : 'de você';
        distanciaDo(item).textContent = `A ${formatarDistancia(metros)} ${referencia}`;
      }
      statusTexto.textContent = doEndereco
        ? 'Do mais perto ao mais longe do endereço informado.'
        : 'Do mais perto ao mais longe de você.';
      status.hidden = false;
    },
  };
}

// No celular os filtros viram uma folha que sobe por baixo; no computador o CSS esconde isso.
function configurarFolhaFiltros() {
  const principal = document.querySelector('.explorar');
  const abrir = document.getElementById('abrir-filtros');
  const corpo = document.getElementById('filtros-corpo');
  if (!abrir || !corpo) return;

  const aberta = () => principal.dataset.folha === 'aberta';

  const abrirFolha = () => {
    principal.dataset.folha = 'aberta';
    abrir.setAttribute('aria-expanded', 'true');
    corpo.setAttribute('role', 'dialog');
    corpo.setAttribute('aria-modal', 'true');
    corpo.setAttribute('aria-labelledby', 'filtros-titulo');
    corpo.querySelector('[data-fechar-folha]').focus();
  };
  const fecharFolha = ({ devolverFoco = true } = {}) => {
    if (!aberta()) return;
    delete principal.dataset.folha;
    abrir.setAttribute('aria-expanded', 'false');
    for (const atributo of ['role', 'aria-modal', 'aria-labelledby']) {
      corpo.removeAttribute(atributo);
    }
    if (devolverFoco) abrir.focus();
  };

  abrir.addEventListener('click', abrirFolha);
  for (const el of principal.querySelectorAll('[data-fechar-folha]')) {
    el.addEventListener('click', () => fecharFolha());
  }

  document.addEventListener('keydown', (e) => {
    if (!aberta()) return;
    if (e.key === 'Escape') return fecharFolha();
    if (e.key !== 'Tab') return;
    const focaveis = [...corpo.querySelectorAll('button, summary, input:not([disabled])')].filter(
      (el) => el.offsetParent !== null,
    );
    const primeiro = focaveis[0];
    const ultimo = focaveis.at(-1);
    if (e.shiftKey && document.activeElement === primeiro) {
      ultimo.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      primeiro.focus();
      e.preventDefault();
    }
  });

  celular.addEventListener('change', () => {
    if (!celular.matches) fecharFolha({ devolverFoco: false });
  });
}

function formatarDistancia(metros) {
  const arredondado = Math.max(10, Math.round(metros / 10) * 10);
  if (arredondado < 1000) return `${arredondado} m`;
  const km = metros / 1000;
  return `${km.toLocaleString('pt-BR', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

// Quando só o tipo de serviço está filtrando, a mensagem fala da categoria.
function mensagemVazio({ termos, tipos, caracteristicas }) {
  if (tipos.length > 0 && termos.length === 0 && caracteristicas.length === 0) {
    return tipos.length === 1
      ? 'Nenhum local encontrado para esta categoria.'
      : 'Nenhum local encontrado para estas categorias.';
  }
  return 'Nenhum local encontrado com esses filtros.';
}

function atualizarContador(nome, quantidade) {
  for (const el of document.querySelectorAll(`[data-contador="${nome}"]`)) {
    el.textContent = quantidade > 0 ? `(${quantidade})` : '';
  }
}

function atualizarUrl(q, tipos, caracteristicas) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  for (const t of tipos) params.append('tipo', t);
  for (const c of caracteristicas) params.append('car', c);
  const busca = params.toString();
  history.replaceState(null, '', busca ? `?${busca}` : location.pathname);
}

// ─── Localização: o GPS fica no navegador; só o endereço digitado vai ao servidor ───

function configurarLocalizacao(mapa, { interagiu, aoCentralizar, aoLocalizar, maisProximos }) {
  const painel = configurarPainelEndereco(mapa, (posicao, cidade) => {
    mostrarPessoa(posicao, 'Endereço informado');
    aoLocalizar(posicao, 'endereco', cidade);
    irParaComProximos(posicao);
  });
  let marcador = null;
  let precisao = null;
  let ultimaPosicao = null;

  const mostrar = (posicao, visao) => {
    ultimaPosicao = posicao;
    aoCentralizar(visao);
    visao();
  };
  const irPara = (posicao) => mostrar(posicao, () => centralizar(mapa, posicao));
  const irParaComProximos = (posicao) => {
    const area = L.latLngBounds([posicao, ...maisProximos(posicao)]);
    mostrar(posicao, () =>
      mapa.fitBounds(area, { padding: [40, 40], maxZoom: ZOOM_CIDADE, animate: false }),
    );
  };

  function mostrarPessoa(posicao, rotulo, raio) {
    marcador?.remove();
    precisao?.remove();
    if (raio && raio < 2000) {
      precisao = L.circle(posicao, {
        radius: raio,
        className: 'precisao-pessoa',
        interactive: false,
      }).addTo(mapa);
    }
    marcador = L.marker(posicao, {
      icon: L.divIcon({
        className: 'marcador-pessoa',
        html: '<span class="marcador-pessoa__ponto" aria-hidden="true"></span>',
        iconSize: [22, 22],
      }),
      title: rotulo,
      alt: rotulo,
      keyboard: false,
      zIndexOffset: 1000,
    })
      .bindTooltip(rotulo)
      .addTo(mapa);
  }

  function localizar({ automatico }) {
    if (!('geolocation' in navigator)) return painel.abrir(AVISOS.semSuporte);
    botao.setAttribute('aria-busy', 'true');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        botao.removeAttribute('aria-busy');
        const posicao = L.latLng(coords.latitude, coords.longitude);
        mostrarPessoa(posicao, 'Você está aqui', coords.accuracy);
        if (!automatico) {
          painel.fechar();
          aoLocalizar(posicao, 'gps');
          return irPara(posicao);
        }
        aoLocalizar(posicao, 'gps');
        if (!interagiu()) irParaComProximos(posicao);
      },
      (erro) => {
        botao.removeAttribute('aria-busy');
        if (erro.code !== erro.PERMISSION_DENIED) return painel.abrir(AVISOS.indisponivel);
        if (!automatico && ultimaPosicao) centralizar(mapa, ultimaPosicao);
        painel.abrir(automatico ? AVISOS.negada : AVISOS.bloqueada);
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  const botao = criar('button', 'localizar__botao');
  botao.type = 'button';
  botao.title = 'Centralizar na minha localização';
  botao.setAttribute('aria-label', botao.title);
  botao.innerHTML = ICONE_LOCALIZAR;
  botao.addEventListener('click', () => localizar({ automatico: false }));
  const barra = criar('div', 'leaflet-bar localizar');
  barra.append(botao);
  adicionarControle(mapa, barra, 'topleft');

  localizar({ automatico: true });
  return { buscarPerto: () => localizar({ automatico: false }) };
}

// Campo para digitar o endereço, sobre o mapa. aoEscolher recebe um L.LatLng e a cidade.
function configurarPainelEndereco(mapa, aoEscolher) {
  const painel = document.getElementById('painel-localizacao');
  const aviso = painel.querySelector('.painel-localizacao__aviso');
  const form = painel.querySelector('form');
  const campo = form.elements.q;
  const enviar = form.querySelector('[type=submit]');
  const opcoes = painel.querySelector('.painel-localizacao__opcoes');
  adicionarControle(mapa, painel, 'topright');

  const abrir = (texto) => {
    aviso.textContent = texto;
    opcoes.replaceChildren();
    painel.hidden = false;
  };
  const fechar = () => (painel.hidden = true);
  const escolher = (resultado) => {
    aoEscolher(L.latLng(resultado), resultado.cidade);
    fechar();
  };

  painel.querySelector('.painel-localizacao__fechar').addEventListener('click', fechar);
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    enviar.disabled = true;
    aviso.textContent = 'Buscando…';
    opcoes.replaceChildren();
    try {
      const resposta = await fetch('/buscar-endereco', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: campo.value }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) {
        aviso.textContent = dados.erro ?? 'Não foi possível buscar.';
      } else if (dados.resultados.length === 0) {
        aviso.textContent =
          'Não encontramos esse endereço no Rio Grande do Sul. Tente incluir o bairro ou a cidade.';
      } else if (dados.resultados.length === 1) {
        escolher(dados.resultados[0]);
      } else {
        aviso.textContent = 'Escolha o endereço certo:';
        mostrarOpcoes(dados.resultados);
      }
    } catch {
      aviso.textContent = 'Não foi possível buscar agora. Tente de novo em instantes.';
    } finally {
      enviar.disabled = false;
    }
  });

  function mostrarOpcoes(resultados) {
    const lista = criar('ul');
    for (const resultado of resultados) {
      const opcao = criar('button', 'painel-localizacao__opcao', resultado.descricao);
      opcao.type = 'button';
      opcao.addEventListener('click', () => escolher(resultado));
      const item = criar('li');
      item.append(opcao);
      lista.append(item);
    }
    opcoes.replaceChildren(lista);
  }

  return { abrir, fechar };
}

// ─── Página do local ────────────────────────────────────────────────────────

function iniciarMapaLocal(el) {
  const posicao = [Number(el.dataset.lat), Number(el.dataset.lng)];
  const mapa = criarMapa(el, { scrollWheelZoom: false });
  mapa.setView(posicao, 16);
  L.marker(posicao, { icon: icone(el.dataset.classe), keyboard: false, interactive: false }).addTo(
    mapa,
  );
  reajustarAoRedimensionar(mapa, () => mapa.setView(posicao, 16, { animate: false }));
}

// ─── Comum ──────────────────────────────────────────────────────────────────

function criarMapa(elemento, opcoes = {}) {
  const mapa = L.map(elemento, { maxZoom: 19, ...opcoes }).setView(PORTO_ALEGRE, 13);
  adicionarMapaBase(mapa);
  return mapa;
}

function centralizar(mapa, posicao) {
  mapa.setView(posicao, Math.max(mapa.getZoom(), ZOOM_PESSOA), { animate: false });
}

// Põe um elemento como controle do Leaflet sem que cliques e rolagem nele mexam no mapa.
function adicionarControle(mapa, elemento, position) {
  const controle = L.control({ position });
  controle.onAdd = () => {
    L.DomEvent.disableClickPropagation(elemento);
    L.DomEvent.disableScrollPropagation(elemento);
    return elemento;
  };
  controle.addTo(mapa);
}

// Recalcula o mapa quando a área muda de tamanho, reenquadrando só se a pessoa não mexeu nele.
function reajustarAoRedimensionar(mapa, enquadrar) {
  let pessoaInteragiu = false;
  const container = mapa.getContainer();
  for (const evento of ['pointerdown', 'wheel', 'keydown']) {
    container.addEventListener(evento, () => (pessoaInteragiu = true), { once: true });
  }
  new ResizeObserver(() => {
    if (container.offsetWidth === 0) return; // escondido (modo lista no celular)
    mapa.invalidateSize();
    if (!pessoaInteragiu) enquadrar();
  }).observe(container);
  return {
    marcarInteracao: () => (pessoaInteragiu = true),
    interagiu: () => pessoaInteragiu,
  };
}

function icone(classe) {
  return L.divIcon({
    className: `marcador ${classe}`,
    html: '<span class="marcador__pino" aria-hidden="true"></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -30],
  });
}

// Monta o popup com DOM + textContent: nenhum dado do banco vira HTML.
function montarPopup(local) {
  const raiz = criar('div', 'popup');
  raiz.append(criar('p', `rotulo-categoria ${local.categoria.classe}`, local.categoria.nome));
  raiz.append(criar('h2', 'popup__titulo', local.nome));
  raiz.append(criar('p', 'popup__endereco', local.endereco));

  if (local.caracteristicas.length > 0) {
    const lista = criar('ul', 'etiquetas');
    for (const nome of local.caracteristicas) lista.append(criar('li', 'etiqueta', nome));
    raiz.append(lista);
  }

  const acoes = criar('p', 'popup__acoes');
  acoes.append(link(local.url, 'Ver detalhes'));
  acoes.append(link(local.comoChegar, 'Como chegar', true));
  raiz.append(acoes);
  return raiz;
}

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto) el.textContent = texto;
  return el;
}

function link(href, texto, externo = false) {
  const a = criar('a', null, texto);
  a.href = href;
  if (externo) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
