import { urlSegura } from './formatadores.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

const escapar = (texto) => texto.replace(/[&<>"']/g, (c) => ESCAPES[c]);
const negrito = (html) => html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

function destino(url) {
  if (/^\/(?!\/)[\w\-./?=&#%]*$/.test(url)) return { href: url, externo: false };
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(url) || /^tel:\+?[\d\s-]+$/i.test(url)) {
    return { href: url, externo: false };
  }
  const http = urlSegura(url);
  return http ? { href: http, externo: true } : null;
}

function emLinha(texto) {
  let html = '';
  let inicio = 0;
  for (const achado of texto.matchAll(LINK)) {
    html += negrito(escapar(texto.slice(inicio, achado.index)));
    const link = destino(achado[2]);
    const alvo = link?.externo ? ' target="_blank" rel="noopener noreferrer"' : '';
    html += link
      ? `<a href="${escapar(link.href)}"${alvo}>${negrito(escapar(achado[1]))}</a>`
      : escapar(achado[0]);
    inicio = achado.index + achado[0].length;
  }
  return html + negrito(escapar(texto.slice(inicio)));
}

// Formato simples para a equipe: "## " é título, "- " é item de lista, linha em branco separa parágrafos.
export function textoParaHtml(texto) {
  const saida = [];
  let paragrafo = [];
  let lista = [];
  let primeiro = true;

  const fechar = () => {
    if (paragrafo.length) {
      const classe = primeiro ? ' class="lead"' : '';
      saida.push(`<p${classe}>${emLinha(paragrafo.join(' '))}</p>`);
      paragrafo = [];
      primeiro = false;
    }
    if (lista.length) {
      saida.push(`<ul>${lista.map((item) => `<li>${emLinha(item)}</li>`).join('')}</ul>`);
      lista = [];
      primeiro = false;
    }
  };

  for (const bruta of String(texto ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')) {
    const linha = bruta.trim();
    if (!linha) {
      fechar();
    } else if (linha.startsWith('## ')) {
      fechar();
      saida.push(`<h2>${emLinha(linha.slice(3))}</h2>`);
      primeiro = false;
    } else if (/^[-*] /.test(linha)) {
      if (paragrafo.length) fechar();
      lista.push(linha.slice(2));
    } else if (lista.length) {
      lista[lista.length - 1] += ` ${linha}`;
    } else {
      paragrafo.push(linha);
    }
  }
  fechar();
  return saida.join('\n');
}
