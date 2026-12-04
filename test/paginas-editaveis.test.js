import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { textoParaHtml } from '../src/utils/textoPagina.js';
import { mockPrisma, restaurarPrisma } from './helpers/mockPrisma.js';
import { prepararAdmins, enviar, logar } from './helpers/painel.js';
import { simularPaginas } from './helpers/paginas.js';

const app = createApp();
let auditoria;
let linhas;

beforeEach(async () => {
  ({ auditoria } = await prepararAdmins());
  linhas = simularPaginas({ sobre: 'Texto antigo.', privacidade: 'Privacidade antiga.' });
  mockPrisma(prisma, '$transaction', async (fn) => fn(prisma));
  mockPrisma(prisma.pagina, 'upsert', async ({ where, update }) => {
    linhas[where.slug] = { slug: where.slug, ...update, atualizadoEm: new Date() };
    return linhas[where.slug];
  });
});

afterEach(restaurarPrisma);

test('formato da página: títulos, listas, negrito, destaque e links seguros', () => {
  const html = textoParaHtml(
    [
      'Primeiro parágrafo.',
      '',
      '## Contato',
      '- **E-mail**: [somos](mailto:somos@somos.org.br)',
      '- Telefone: [51 3062](tel:+555130620070)',
      '',
      'Veja o [site](https://somos.org.br) e [envie](/enviar).',
    ].join('\n'),
  );
  assert.match(html, /^<p class="lead">Primeiro parágrafo\.<\/p>/);
  assert.match(html, /<h2>Contato<\/h2>/);
  assert.match(
    html,
    /<li><strong>E-mail<\/strong>: <a href="mailto:somos@somos\.org\.br">somos<\/a><\/li>/,
  );
  assert.match(html, /<a href="tel:\+555130620070">/);
  assert.match(
    html,
    /<a href="https:\/\/somos\.org\.br\/" target="_blank" rel="noopener noreferrer">site<\/a>/,
  );
  assert.match(html, /<a href="\/enviar">envie<\/a>/);
});

test('formato da página escapa HTML e recusa links perigosos', () => {
  const html = textoParaHtml(
    '<script>alert(1)</script> [x](javascript:alert(1)) [y](//outro.site) [z](https://a.b/"onclick=1)',
  );
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.doesNotMatch(html, /href="\/\/outro/);
  assert.doesNotMatch(html, /"onclick/);
});

test('o site mostra o texto salvo no banco', async () => {
  linhas.sobre.conteudo = 'Texto da ONG com <b>tag</b>.';
  const res = await request(app).get('/sobre');
  assert.match(res.text, /<h1>Sobre o Mapa SerQueer<\/h1>/);
  assert.match(res.text, /Texto da ONG com &lt;b&gt;tag&lt;\/b&gt;\./);
});

test('a autoria do projeto no Sobre fica fixa, fora do texto editável', async () => {
  linhas.sobre.conteudo = 'Texto trocado pela equipe.';
  const res = await request(app).get('/sobre');
  assert.match(res.text, /<h2>Equipe do projeto<\/h2>/);
  assert.match(
    res.text,
    /Gustavo Dullius,\s+Pedro Henrique Rosa, Samantha Dias e Vitória Assumpção/,
  );
});

test('editor não edita as páginas do site', async () => {
  const editor = await logar(app, 'editor@teste.test');
  assert.equal((await editor.get('/painel/paginas/sobre')).status, 403);
  const res = await enviar(editor, '/painel/paginas/sobre', { conteudo: 'x', versao: '' });
  assert.equal(res.status, 403);
});

test('admin edita o Sobre na aba Páginas do site, com histórico', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const form = await admin.get('/painel/paginas/sobre');
  assert.equal(form.status, 200);
  assert.match(form.text, /href="\/painel\/canais-denuncia" aria-current="page">Páginas do site/);
  assert.match(form.text, /href="\/painel\/paginas\/sobre" aria-current="page">Sobre/);
  assert.match(form.text, /Texto antigo\./);
  const versao = form.text.match(/name="versao" value="([^"]+)"/)[1];

  const res = await enviar(admin, '/painel/paginas/sobre', {
    conteudo: 'Feito por Vitória Silva.',
    versao,
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/painel/paginas/sobre');
  const log = auditoria.find((l) => l.acao === 'pagina.atualizar');
  assert.deepEqual(log.detalhes, {
    pagina: 'sobre',
    antes: 'Texto antigo.',
    depois: 'Feito por Vitória Silva.',
  });
  assert.match((await request(app).get('/sobre')).text, /Feito por Vitória Silva\./);
});

test('salvar sobre uma versão antiga não apaga a edição de outra pessoa', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const res = await enviar(admin, '/painel/paginas/privacidade', {
    conteudo: 'Meu texto novo.',
    versao: '2020-01-01T00:00:00.000Z',
  });
  assert.equal(res.status, 409);
  assert.match(res.text, /Outra pessoa salvou esta página/);
  assert.match(res.text, /Meu texto novo\./);
  assert.equal(prisma.pagina.upsert.mock.callCount(), 0);
});

test('texto vazio é recusado e página desconhecida não existe', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const vazio = await enviar(admin, '/painel/paginas/sobre', { conteudo: '  ', versao: '' });
  assert.equal(vazio.status, 400);
  assert.match(vazio.text, /Informe o texto da página/);
  assert.equal((await admin.get('/painel/paginas/inicio')).status, 404);
  assert.equal((await admin.get('/painel/paginas/constructor')).status, 404);
});
