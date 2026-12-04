import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db/prisma.js';
import { enviarResumoDiario } from '../src/services/rotinasService.js';
import { mockPrisma, restaurarPrisma } from './helpers/mockPrisma.js';

const HORA = 60 * 60 * 1000;
const agora = new Date('2026-11-27T11:00:00Z');
let execucao;
let novos;
let emails;

beforeEach(() => {
  execucao = null;
  novos = [];
  emails = [];
  mockPrisma(prisma.rotinaExecucao, 'findUnique', async () => (execucao ? { ...execucao } : null));
  mockPrisma(prisma.rotinaExecucao, 'create', async ({ data }) => (execucao = { ...data }));
  mockPrisma(prisma.rotinaExecucao, 'updateMany', async ({ where, data }) => {
    if (!execucao || execucao.executadaEm > where.executadaEm.lte) return { count: 0 };
    execucao.executadaEm = data.executadaEm;
    return { count: 1 };
  });
  mockPrisma(prisma.envio, 'groupBy', async () => novos);
  mockPrisma(prisma.envio, 'count', async () => 5);
  mockPrisma(prisma.admin, 'findMany', async ({ where }) => {
    assert.deepEqual(where, { papel: 'ADMIN', ativo: true, precisaTrocarSenha: false });
    return [{ email: 'a@ong.test' }, { email: 'b@ong.test' }];
  });
  mock.method(console, 'info', (texto) => emails.push(texto));
});

afterEach(() => {
  restaurarPrisma();
  mock.restoreAll();
});

test('manda a contagem por tipo a cada pessoa da equipe, sem o conteúdo dos relatos', async () => {
  novos = [
    { tipo: 'DISCRIMINACAO', _count: { _all: 2 } },
    { tipo: 'SUGESTAO_LOCAL', _count: { _all: 1 } },
  ];
  const resultado = await enviarResumoDiario(agora);
  assert.deepEqual(resultado, { enviado: true, novos: 3, destinatarios: 2 });
  assert.equal(emails.length, 2);
  assert.match(emails[0], /Para: a@ong\.test/);
  assert.match(emails[1], /Para: b@ong\.test/);
  assert.match(emails[0], /Relatos de discriminação: 2/);
  assert.match(emails[0], /Sugestões de local: 1/);
  assert.match(emails[0], /aguardando moderação no total: 5/);
  assert.match(emails[0], /\/painel\/envios\?status=NOVO/);
  const consulta = prisma.envio.groupBy.mock.calls[0].arguments[0];
  assert.deepEqual(consulta.by, ['tipo']);
  assert.equal(consulta.select, undefined);
});

test('sem envios novos, não manda e-mail', async () => {
  const resultado = await enviarResumoDiario(agora);
  assert.deepEqual(resultado, { enviado: false, motivo: 'nenhum envio novo' });
  assert.equal(emails.length, 0);
});

test('não manda dois resumos no mesmo dia e conta só o que chegou desde o anterior', async () => {
  execucao = { nome: 'resumo-diario', executadaEm: new Date(agora - 5 * HORA) };
  novos = [{ tipo: 'ELOGIO', _count: { _all: 1 } }];
  const repetido = await enviarResumoDiario(agora);
  assert.equal(repetido.enviado, false);
  assert.equal(prisma.envio.groupBy.mock.callCount(), 0);

  const ontem = new Date(agora - 23 * HORA);
  execucao.executadaEm = ontem;
  const resultado = await enviarResumoDiario(agora);
  assert.equal(resultado.enviado, true);
  const { where } = prisma.envio.groupBy.mock.calls[0].arguments[0];
  assert.deepEqual(where.criadoEm, { gt: ontem, lte: agora });
  assert.equal(execucao.executadaEm, agora);
});
