import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { anoMesBrasilia } from '../src/utils/periodo.js';
import { mockPrisma, restaurarPrisma } from './helpers/mockPrisma.js';
import { prepararAdmins, logar } from './helpers/painel.js';

const app = createApp();
let consultasEnvio;

const VISITAS = [
  { ano: 2025, mes: 12, total: 3 },
  { ano: 2026, mes: 1, total: 10 },
  { ano: 2026, mes: 3, total: 5 },
  { ano: 2026, mes: 11, total: 8 },
];

function simularVisitas(linhas) {
  mockPrisma(prisma.visitaMensal, 'findMany', async ({ where, distinct }) =>
    distinct
      ? [...new Set(linhas.map((l) => l.ano))].map((ano) => ({ ano }))
      : linhas.filter((l) => l.ano >= where.ano.gte && l.ano <= where.ano.lte),
  );
}

beforeEach(async () => {
  await prepararAdmins();
  consultasEnvio = [];
  mockPrisma(prisma.local, 'count', async () => 0);
  mockPrisma(prisma.envio, 'count', async () => 0);
  simularVisitas(VISITAS);
  mockPrisma(prisma.envio, 'groupBy', async (args) => {
    consultasEnvio.push(args);
    return [
      { tipo: 'ELOGIO', status: 'NOVO', _count: { _all: 2 } },
      { tipo: 'ELOGIO', status: 'RESOLVIDO', _count: { _all: 1 } },
      { tipo: 'RECLAMACAO', status: 'NOVO', _count: { _all: 4 } },
    ];
  });
});
afterEach(restaurarPrisma);

test('a página antiga de métricas não existe mais', async () => {
  const agente = await logar(app, 'admin@teste.test');
  assert.equal((await agente.get('/painel/metricas')).status, 404);
});

test('edição vê o início sem métricas', async () => {
  const agente = await logar(app, 'editor@teste.test');
  const res = await agente.get('/painel?ano=abc');
  assert.equal(res.status, 200);
  assert.doesNotMatch(res.text, /Métricas|Visitantes por mês/);
  assert.equal(consultasEnvio.length, 0);
});

test('só o ano escolhido: visitantes mês a mês e envios do ano inteiro', async () => {
  const agente = await logar(app, 'admin@teste.test');
  const res = await agente.get('/painel?ano=2026');
  assert.equal(res.status, 200);
  assert.match(res.text, /<strong>23<\/strong> em 2026/);
  assert.match(res.text, /aria-label="fevereiro de 2026: 0"/);
  assert.match(res.text, /aria-label="janeiro de 2026: 10"[\s\S]*?--proporcao: 100%/);
  assert.equal(res.text.match(/grafico-colunas__item/g).length, 12);
  assert.doesNotMatch(res.text, /dezembro de 2025/);
  const { gte, lt } = consultasEnvio[0].where.criadoEm;
  assert.equal(gte.toISOString(), '2026-01-01T03:00:00.000Z');
  assert.equal(lt.toISOString(), '2027-01-01T03:00:00.000Z');
  assert.match(res.text, /<option value="2025" >2025<\/option>/);
  assert.match(res.text, /data-envio-automatico/);
});

test('com datas, visitantes e envios ficam no período, mesmo virando o ano', async () => {
  const agente = await logar(app, 'admin@teste.test');
  const res = await agente.get('/painel?ano=2026&inicio=2025-12-10&fim=2026-01-05');
  assert.equal(res.status, 200);
  assert.equal(res.text.match(/grafico-colunas__item/g).length, 2);
  assert.match(res.text, /aria-label="dezembro de 2025: 3"/);
  assert.match(res.text, /aria-label="janeiro de 2026: 10"/);
  assert.match(res.text, />Dez\/25</);
  assert.match(res.text, /<strong>13<\/strong> de 10 de dezembro de 2025 a 5 de janeiro de 2026/);
  const { gte, lt } = consultasEnvio[0].where.criadoEm;
  assert.equal(gte.toISOString(), '2025-12-10T03:00:00.000Z');
  assert.equal(lt.toISOString(), '2026-01-06T03:00:00.000Z');
  assert.match(res.text, /<select id="ano" name="ano" class="seletor" disabled>/);
  assert.match(res.text, /Limpar filtros/);
});

test('o cartão do mês atual mostra os visitantes deste mês, mesmo com outro ano filtrado', async () => {
  const agora = anoMesBrasilia();
  simularVisitas([{ ano: agora.ano, mes: agora.mes, total: 42 }]);
  const agente = await logar(app, 'admin@teste.test');
  const res = await agente.get(`/painel?ano=${agora.ano - 1}`);
  assert.match(res.text, /indicador__numero">42</);
});

test('envios por tipo trazem o total e o detalhe por situação, sem tabela repetida', async () => {
  const agente = await logar(app, 'admin@teste.test');
  const res = await agente.get('/painel?ano=2026');
  assert.match(
    res.text,
    />Elogio<\/a>[\s\S]*?>3<\/strong>\s*<span class="grafico-barras__detalhe">2 novos · 1 resolvido</,
  );
  assert.match(res.text, /<strong>7<\/strong> em 2026/);
  assert.match(res.text, /href="\/painel\/envios\?tipo=RECLAMACAO"/);
  assert.doesNotMatch(res.text, /<table/);
});

test('filtros inválidos dão 400', async () => {
  const agente = await logar(app, 'admin@teste.test');
  for (const consulta of [
    'ano=abc',
    'ano=0x7e9',
    'ano=%202026',
    'ano=2026.0',
    'ano=1999',
    'ano=2026&ano=2025',
    'inicio=2026-02-30',
    'inicio=2026-11-10&fim=2026-11-01',
    'fim=ontem',
  ]) {
    const res = await agente.get(`/painel?${consulta}`);
    assert.equal(res.status, 400, consulta);
  }
});

test('exige login', async () => {
  const res = await request(app).get('/painel');
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/painel\/entrar/);
});
