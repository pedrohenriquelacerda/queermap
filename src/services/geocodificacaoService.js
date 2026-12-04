import { env } from '../config/env.js';

// Busca no Nominatim respeitando a política dele: User-Agent próprio e 1 consulta por segundo.

const URL_NOMINATIM = 'https://nominatim.openstreetmap.org';
const INTERVALO_MS = 1100;
let proximaLiberada = 0;

// Retângulo do Rio Grande do Sul (oeste, norte, leste, sul), para a busca do mapa público.
export const REGIAO_RS = '-57.65,-27.08,-49.69,-33.75';

const cidadeDo = (a) => a?.city ?? a?.town ?? a?.village ?? a?.municipality ?? '';

async function aguardarVez() {
  const agora = Date.now();
  const espera = Math.max(0, proximaLiberada - agora);
  proximaLiberada = Math.max(agora, proximaLiberada) + INTERVALO_MS;
  if (espera) await new Promise((r) => setTimeout(r, espera));
}

async function consultar(url) {
  await aguardarVez();
  const resposta = await fetch(url, {
    headers: { 'User-Agent': `MapaSerQueer/0.1 (${env.siteUrl})` },
    signal: AbortSignal.timeout(8000),
  });
  if (!resposta.ok) throw new Error(`Nominatim respondeu ${resposta.status}`);
  return resposta.json();
}

// Com `regiao`, só devolve resultados dentro do retângulo.
export async function buscarEndereco(consulta, { regiao } = {}) {
  const url = new URL(`${URL_NOMINATIM}/search`);
  url.search = new URLSearchParams({
    q: consulta,
    format: 'jsonv2',
    countrycodes: 'br',
    limit: '5',
    addressdetails: '1',
    'accept-language': 'pt-BR',
  });
  if (regiao) {
    url.searchParams.set('viewbox', regiao);
    url.searchParams.set('bounded', '1');
  }

  const resultados = await consultar(url);
  return resultados.map((r) => ({
    lat: Number(r.lat),
    lng: Number(r.lon),
    descricao: r.display_name,
    cidade: cidadeDo(r.address),
  }));
}

// Endereço de um ponto do mapa, nos campos do formulário de local; null se não houver endereço ali.
export async function enderecoDaPosicao(lat, lng) {
  const url = new URL(`${URL_NOMINATIM}/reverse`);
  url.search = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '18',
    'accept-language': 'pt-BR',
  });
  const { address: a } = await consultar(url);
  if (!a) return null;
  return {
    logradouro: a.road ?? a.pedestrian ?? a.footway ?? a.path ?? '',
    numero: a.house_number ?? '',
    bairro: a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? '',
    cep: a.postcode ?? '',
    cidade: cidadeDo(a),
    uf: (a['ISO3166-2-lvl4'] ?? '').replace(/^BR-/, ''),
  };
}
