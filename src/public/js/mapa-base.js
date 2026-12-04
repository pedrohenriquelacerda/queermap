// Mapa base do site e do painel: estilo "liberty" do OpenFreeMap via MapLibre, com o OpenStreetMap raster de reserva.

const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
const TILES_OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const ATRIBUICAO_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ATRIBUICAO_VETORIAL =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
  '&copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> ' +
  'Dados do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

let bibliotecas;

function temWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function carregarScript(src) {
  return new Promise((resolver, rejeitar) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolver;
    script.onerror = () => rejeitar(new Error(`Não foi possível carregar ${src}`));
    document.head.append(script);
  });
}

// O MapLibre (~1 MB) só é baixado quando um mapa é aberto.
function carregarMapLibre() {
  bibliotecas ??= (async () => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/vendor/maplibre/maplibre-gl.css';
    document.head.append(css);

    // O plugin do Leaflet procura o MapLibre em window.maplibregl.
    window.maplibregl = await import('/vendor/maplibre/maplibre-gl.mjs');
    await carregarScript('/vendor/maplibre-leaflet/leaflet-maplibre-gl.js');
  })();
  return bibliotecas;
}

function adicionarRaster(mapa) {
  return L.tileLayer(TILES_OSM, { maxZoom: 19, attribution: ATRIBUICAO_OSM }).addTo(mapa);
}

// Comércios, pontos turísticos e paradas ficam na camada "poi".
function esconderComercios(gl) {
  for (const camada of gl.getStyle().layers) {
    if (camada['source-layer'] === 'poi') gl.setLayoutProperty(camada.id, 'visibility', 'none');
  }
}

// Vias brancas com contorno cinza no lugar do amarelo e laranja do liberty.
function neutralizarRuas(gl) {
  for (const camada of gl.getStyle().layers) {
    if (camada['source-layer'] !== 'transportation' || camada.type !== 'line') continue;
    if (/rail|path_pedestrian/.test(camada.id)) continue;
    gl.setPaintProperty(
      camada.id,
      'line-color',
      camada.id.endsWith('_casing') ? '#d6d3cf' : '#fff',
    );
  }
}

// Verde liso no lugar do desenho de capim dos banhados.
function simplificarBanhados(gl) {
  if (!gl.getLayer('landcover_wetland')) return;
  gl.setPaintProperty('landcover_wetland', 'fill-pattern', undefined);
  gl.setPaintProperty('landcover_wetland', 'fill-color', '#dde8cf');
}

// Nome em português ou, na falta dele, o nome local, em vez do inglês ("Guaíba Lake").
const NOME = ['coalesce', ['get', 'name:pt'], ['get', 'name']];
const NOME_EM_PORTUGUES = ['match', ['to-string', NOME], 'Rio Guaíba', 'Lago Guaíba', NOME];

function nomesEmPortugues(gl) {
  for (const camada of gl.getStyle().layers) {
    const texto = camada.layout?.['text-field'];
    if (texto && JSON.stringify(texto).includes('name_en')) {
      gl.setLayoutProperty(camada.id, 'text-field', NOME_EM_PORTUGUES);
    }
  }
}

export function adicionarMapaBase(mapa) {
  if (!temWebGL()) {
    adicionarRaster(mapa);
    return;
  }

  carregarMapLibre()
    .then(() => {
      const camada = L.maplibreGL({
        style: ESTILO,
        attributionControl: { customAttribution: ATRIBUICAO_VETORIAL },
      }).addTo(mapa);
      const gl = camada.getMaplibreMap();
      let estiloCarregou = false;
      let usouReserva = false;

      gl.once('styledata', () => {
        estiloCarregou = true;
        esconderComercios(gl);
        neutralizarRuas(gl);
        simplificarBanhados(gl);
        nomesEmPortugues(gl);
      });
      // Só troca para a reserva se o estilo nem chegou a carregar.
      gl.on('error', () => {
        if (estiloCarregou || usouReserva) return;
        usouReserva = true;
        mapa.removeLayer(camada);
        adicionarRaster(mapa);
      });
    })
    .catch(() => adicionarRaster(mapa));
}
