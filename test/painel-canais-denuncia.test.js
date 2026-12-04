import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { mockPrisma, restaurarPrisma } from './helpers/mockPrisma.js';
import { prepararAdmins, enviar, logar } from './helpers/painel.js';

const app = createApp();
let canais;
let auditoria;

beforeEach(async () => {
  ({ auditoria } = await prepararAdmins());
  canais = [
    {
      id: 1,
      slug: 'disque-100',
      grupo: 'DENUNCIA',
      nome: 'Disque 100 · Direitos Humanos',
      descricao: 'Recebe denúncias de direitos humanos.',
      telefone: '100',
      link: 'https://www.gov.br/pt-br/servicos/denunciar-violacao-de-direitos-humanos',
      ordem: 1,
      ativo: true,
    },
  ];
  mockPrisma(prisma.canalDenuncia, 'findMany', async ({ where } = {}) =>
    canais
      .filter((c) => !where?.ativo || c.ativo)
      .filter((c) => !where?.grupo || c.grupo === where.grupo)
      .filter((c) => c.id !== where?.id?.not)
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)),
  );
  mockPrisma(prisma, '$transaction', async (operacoes) => Promise.all(operacoes));
  mockPrisma(
    prisma.canalDenuncia,
    'findUnique',
    async ({ where }) => canais.find((canal) => canal.id === where.id) ?? null,
  );
  mockPrisma(prisma.canalDenuncia, 'update', async ({ where, data }) => {
    const canal = canais.find((item) => item.id === where.id);
    Object.assign(canal, data);
    return canal;
  });
});

afterEach(restaurarPrisma);

test('editor não gerencia canais de denúncia', async () => {
  const editor = await logar(app, 'editor@teste.test');
  assert.equal((await editor.get('/painel/canais-denuncia')).status, 403);
});

test('admin edita telefone, link e dados do canal no painel', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const pagina = await admin.get('/painel/canais-denuncia');
  assert.equal(pagina.status, 200);
  assert.match(pagina.text, /Disque 100/);

  const res = await enviar(admin, '/painel/canais-denuncia/1', {
    grupo: 'DENUNCIA',
    nome: 'Disque Direitos Humanos',
    descricao: 'Atendimento gratuito.',
    telefone: '100',
    link: 'https://www.gov.br/pt-br/servicos/denunciar-violacao-de-direitos-humanos',
    ordem: '1',
    ativo: 'on',
  });
  assert.equal(res.status, 302);
  assert.equal(canais[0].nome, 'Disque Direitos Humanos');
  assert.equal(canais[0].ativo, true);
  assert.ok(auditoria.some((log) => log.acao === 'canal_denuncia.atualizar'));

  const publico = await request(app).get('/canais-de-denuncia');
  assert.match(publico.text, /Disque Direitos Humanos/);
});

test('admin não consegue salvar link inseguro e pode ocultar um canal', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const inseguro = await enviar(admin, '/painel/canais-denuncia/1', {
    grupo: 'DENUNCIA',
    nome: canais[0].nome,
    descricao: canais[0].descricao,
    telefone: canais[0].telefone,
    link: 'javascript:alert(1)',
    ordem: '1',
    ativo: 'on',
  });
  assert.equal(inseguro.status, 400);
  assert.match(inseguro.text, /Use um link http:\/\/ ou https:\/\/ válido/);
  assert.equal(
    canais[0].link,
    'https://www.gov.br/pt-br/servicos/denunciar-violacao-de-direitos-humanos',
  );

  const oculto = await enviar(admin, '/painel/canais-denuncia/1', {
    grupo: 'DENUNCIA',
    nome: canais[0].nome,
    descricao: canais[0].descricao,
    telefone: canais[0].telefone,
    link: canais[0].link,
    ordem: '1',
  });
  assert.equal(oculto.status, 302);
  assert.equal(canais[0].ativo, false);
  const publico = await request(app).get('/canais-de-denuncia');
  assert.doesNotMatch(publico.text, /href="tel:100"/);
});

test('lista os canais e só abre o formulário do canal escolhido', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const lista = await admin.get('/painel/canais-denuncia');
  assert.match(lista.text, /href="\/painel\/canais-denuncia\?canal=1"/);
  assert.doesNotMatch(lista.text, /name="telefone"/);
  const aberto = await admin.get('/painel/canais-denuncia?canal=1');
  assert.match(aberto.text, /action="\/painel\/canais-denuncia\/1"/);
  assert.match(aberto.text, /<option value="1" selected>/);
  const inexistente = await admin.get('/painel/canais-denuncia?canal=99');
  assert.doesNotMatch(inexistente.text, /name="telefone"/);
});

test('admin cadastra um canal novo com slug próprio e auditoria', async () => {
  mockPrisma(prisma.canalDenuncia, 'create', async ({ data }) => {
    const canal = { id: 2, ...data };
    canais.push(canal);
    return canal;
  });
  const admin = await logar(app, 'admin@teste.test');
  const formulario = await admin.get('/painel/canais-denuncia?novo');
  assert.match(formulario.text, /action="\/painel\/canais-denuncia"/);
  assert.match(formulario.text, /Cadastrar canal/);
  const res = await enviar(admin, '/painel/canais-denuncia', {
    grupo: 'APOIO_EMOCIONAL',
    nome: 'Linha de Acolhimento',
    descricao: 'Escuta e acolhimento por telefone.',
    telefone: '0800 000 0000',
    link: 'https://acolhimento.exemplo.org',
    ordem: '5',
    ativo: 'on',
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/painel/canais-denuncia?canal=2');
  assert.equal(canais[1].slug, 'linha-de-acolhimento');
  assert.equal(canais[1].grupo, 'APOIO_EMOCIONAL');
  assert.ok(auditoria.some((log) => log.acao === 'canal_denuncia.criar'));
  const publico = await request(app).get('/canais-de-denuncia');
  const [, apoio] = publico.text.split('<h2>Apoio emocional</h2>');
  assert.match(apoio, /Linha de Acolhimento/);
  const invalido = await enviar(admin, '/painel/canais-denuncia', { nome: 'Sem dados' });
  assert.equal(invalido.status, 400);
  assert.match(invalido.text, /Escolha a seção do canal/);
  assert.match(invalido.text, /value="Sem dados"/);
  assert.equal(canais.length, 2);
});

test('a posição de um canal empurra os outros da mesma seção, sem números repetidos', async () => {
  canais.push(
    { ...canais[0], id: 2, slug: 'b', nome: 'Canal B', ordem: 2 },
    { ...canais[0], id: 3, slug: 'c', nome: 'Canal C', ordem: 3 },
    { ...canais[0], id: 4, slug: 'cvv', nome: 'CVV', grupo: 'APOIO_EMOCIONAL', ordem: 1 },
  );
  const admin = await logar(app, 'admin@teste.test');
  const { id, ...canalC } = canais[2];
  await enviar(admin, `/painel/canais-denuncia/${id}`, { ...canalC, ordem: '1', ativo: 'on' });
  const ordens = Object.fromEntries(canais.map((c) => [c.nome, c.ordem]));
  assert.deepEqual(ordens, {
    'Disque 100 · Direitos Humanos': 2,
    'Canal B': 3,
    'Canal C': 1,
    CVV: 1,
  });
});

test('erro ao salvar mostra todos os problemas e mantém o que foi digitado', async () => {
  const admin = await logar(app, 'admin@teste.test');
  const res = await enviar(admin, '/painel/canais-denuncia/1', {
    grupo: 'DENUNCIA',
    nome: 'Nome digitado agora',
    descricao: canais[0].descricao,
    telefone: 'x',
    link: canais[0].link,
    ordem: '150',
    ativo: 'on',
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /Informe um telefone válido/);
  assert.match(res.text, /Use um número de 1 a 99/);
  assert.match(res.text, /value="Nome digitado agora"/);
  assert.equal(canais[0].nome, 'Disque 100 · Direitos Humanos');
});
