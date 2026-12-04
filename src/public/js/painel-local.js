// Posiciona o local no mapa com busca de endereço e pino arrastável.

import { adicionarMapaBase } from './mapa-base.js';

const PORTO_ALEGRE = [-30.0346, -51.2177];
const elementoMapa = document.getElementById('mapa-form');

if (elementoMapa) {
  const form = document.getElementById('form-local');
  const lat = form.elements.latitude;
  const lng = form.elements.longitude;
  const resultados = document.getElementById('resultados-endereco');
  const botaoBuscar = document.getElementById('buscar-endereco');

  const posicaoInicial = () => {
    const a = Number.parseFloat(lat.value);
    const b = Number.parseFloat(lng.value);
    return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
  };

  const inicial = posicaoInicial();
  const mapa = L.map(elementoMapa, { maxZoom: 19 }).setView(
    inicial ?? PORTO_ALEGRE,
    inicial ? 17 : 12,
  );
  adicionarMapaBase(mapa);

  const icone = L.divIcon({
    className: 'marcador marcador--cor-cinza',
    html: '<span class="marcador__pino" aria-hidden="true"></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
  });
  const pino = L.marker(inicial ?? PORTO_ALEGRE, {
    draggable: true,
    icon: icone,
    title: 'Arraste para ajustar',
  });
  if (inicial) pino.addTo(mapa);

  const posicionar = (latlng, { centralizar = false, preencher = false } = {}) => {
    pino.setLatLng(latlng);
    if (!mapa.hasLayer(pino)) pino.addTo(mapa);
    lat.value = latlng.lat.toFixed(6);
    lng.value = latlng.lng.toFixed(6);
    if (centralizar) mapa.setView(latlng, 17, { animate: false });
    if (preencher) preencherEndereco(latlng);
  };

  pino.on('dragend', () => posicionar(pino.getLatLng(), { preencher: true }));
  mapa.on('click', (e) => posicionar(e.latlng, { preencher: true }));

  // O último pedido vence, para cliques seguidos não trazerem um endereço antigo.
  let pedidoEndereco = 0;
  async function preencherEndereco(latlng) {
    const pedido = ++pedidoEndereco;
    mostrar('Buscando o endereço deste ponto…');
    try {
      const resposta = await fetch(
        `/painel/locais/endereco?lat=${latlng.lat.toFixed(6)}&lng=${latlng.lng.toFixed(6)}`,
        { headers: { Accept: 'application/json' } },
      );
      const dados = await resposta.json();
      if (pedido !== pedidoEndereco) return;
      if (!resposta.ok) return mostrar(dados.erro ?? 'Não foi possível descobrir o endereço.');
      if (!dados.endereco) return mostrar('Não há endereço neste ponto. Preencha à mão.');
      for (const [nome, valor] of Object.entries(dados.endereco)) {
        if (valor && form.elements[nome]) form.elements[nome].value = valor;
      }
      mostrar('Endereço preenchido a partir do pino. Confira os campos.');
    } catch {
      if (pedido === pedidoEndereco) mostrar('Não foi possível descobrir o endereço agora.');
    }
  }

  new ResizeObserver(() => mapa.invalidateSize()).observe(elementoMapa);

  botaoBuscar.hidden = false;
  botaoBuscar.addEventListener('click', async () => {
    const campos = ['logradouro', 'numero', 'bairro', 'cidade', 'uf'].map((n) =>
      form.elements[n].value.trim(),
    );
    const [rua, numero, bairro, cidade, uf] = campos;
    if (!rua) {
      mostrar('Preencha a rua ou avenida antes de buscar.');
      form.elements.logradouro.focus();
      return;
    }
    const consulta = [[rua, numero].filter(Boolean).join(', '), bairro, cidade, uf]
      .filter(Boolean)
      .join(', ');

    botaoBuscar.disabled = true;
    mostrar('Buscando…');
    try {
      const resposta = await fetch(
        `/painel/locais/geocodificar?q=${encodeURIComponent(consulta)}`,
        {
          headers: { Accept: 'application/json' },
        },
      );
      const dados = await resposta.json();
      if (!resposta.ok) return mostrar(dados.erro ?? 'Não foi possível buscar.');
      if (dados.resultados.length === 0) {
        return mostrar(
          'Endereço não encontrado. Confira os dados ou clique no mapa para posicionar.',
        );
      }
      if (dados.resultados.length === 1) {
        posicionar(L.latLng(dados.resultados[0]), { centralizar: true });
        return mostrar('Pino posicionado. Confira e arraste para ajustar, se precisar.');
      }
      mostrarOpcoes(dados.resultados);
    } catch {
      mostrar('Não foi possível buscar agora. Clique no mapa para posicionar.');
    } finally {
      botaoBuscar.disabled = false;
    }
  });

  function mostrar(texto) {
    resultados.replaceChildren(
      texto ? Object.assign(document.createElement('p'), { textContent: texto }) : '',
    );
  }

  function mostrarOpcoes(lista) {
    const titulo = Object.assign(document.createElement('p'), {
      textContent: 'Escolha o endereço certo:',
    });
    const ul = document.createElement('ul');
    for (const r of lista) {
      const botao = Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'resultados-endereco__opcao',
        textContent: r.descricao,
      });
      botao.addEventListener('click', () => {
        posicionar(L.latLng(r), { centralizar: true });
        mostrar('Pino posicionado. Confira e arraste para ajustar, se precisar.');
      });
      const li = document.createElement('li');
      li.append(botao);
      ul.append(li);
    }
    resultados.replaceChildren(titulo, ul);
  }
}
