import { prisma } from '../db/prisma.js';
import { hmac, mesmoHash } from '../utils/hash.js';

export const STATUS = ['NOVO', 'EM_ANALISE', 'RESOLVIDO', 'ARQUIVADO'];

export const TIPOS = ['SUGESTAO_LOCAL', 'ELOGIO', 'RECLAMACAO', 'DISCRIMINACAO'];

function filtro({ tipo, status, naoLidos, sinalizados } = {}) {
  return {
    ...(tipo ? { tipo } : {}),
    ...(status ? { status } : {}),
    ...(naoLidos ? { lidoEm: null } : {}),
    ...(sinalizados ? { sinalizado: true } : {}),
  };
}

export function listar({ ordem = 'recentes', pagina = 1, ...filtros } = {}) {
  const direcao = ordem === 'antigos' ? 'asc' : 'desc';
  return prisma.envio.findMany({
    where: filtro(filtros),
    select: {
      id: true,
      tipo: true,
      status: true,
      criadoEm: true,
      lidoEm: true,
      nomeLocalSugerido: true,
      nomeLocalRelato: true,
      local: { select: { nome: true } },
      categoriaSugerida: { select: { nome: true } },
      categoriaSugeridaOutra: true,
      sinalizado: true,
      motivoFiltro: true,
    },
    orderBy: [{ criadoEm: direcao }, { id: direcao }],
    skip: (pagina - 1) * 50,
    take: 51,
  });
}

export async function contarPorSituacao({ tipo, naoLidos, sinalizados } = {}) {
  const grupos = await prisma.envio.groupBy({
    by: ['status'],
    where: filtro({ tipo, naoLidos, sinalizados }),
    _count: { _all: true },
  });
  const contagens = Object.fromEntries(STATUS.map((s) => [s, 0]));
  for (const g of grupos) contagens[g.status] = g._count._all;
  return contagens;
}

export async function vizinhos(envio, filtros) {
  const { id, criadoEm } = envio;
  const [anterior, proximo] = await Promise.all([
    prisma.envio.findFirst({
      where: {
        ...filtro(filtros),
        OR: [{ criadoEm: { gt: criadoEm } }, { criadoEm, id: { gt: id } }],
      },
      select: { id: true },
      orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }],
    }),
    prisma.envio.findFirst({
      where: {
        ...filtro(filtros),
        OR: [{ criadoEm: { lt: criadoEm } }, { criadoEm, id: { lt: id } }],
      },
      select: { id: true },
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
    }),
  ]);
  return { anterior: anterior?.id ?? null, proximo: proximo?.id ?? null };
}

export function buscar(id) {
  return prisma.envio.findUnique({
    where: { id },
    include: { local: { select: { nome: true } }, categoriaSugerida: { select: { nome: true } } },
  });
}

export function versaoNotas(envio) {
  return hmac(JSON.stringify(['notas-envio', envio.id, envio.notasInternas ?? null]));
}

export function versaoSituacao(envio) {
  return hmac(JSON.stringify(['situacao-envio', envio.id, envio.status]));
}

// Altera e audita na mesma transação Serializable, recusando formulários com versão antiga.
export async function alterar(id, adminId, acao, valor, versaoEsperada) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const atual = await tx.envio.findUnique({ where: { id } });
        if (!atual) return null;
        let data;
        let detalhes;
        if (acao === 'ler') {
          if (atual.lidoEm) return atual;
          data = { lidoEm: new Date() };
          detalhes = null;
        } else if (acao === 'situacao') {
          if (!mesmoHash(versaoEsperada, versaoSituacao(atual))) {
            const conflito = new Error(
              'A situação foi alterada por outra pessoa. Confira a situação atual antes de salvar novamente.',
            );
            conflito.status = 409;
            throw conflito;
          }
          if (atual.status === valor) return atual;
          data = {
            status: valor,
            resolvidoEm: valor === 'RESOLVIDO' ? new Date() : null,
          };
          detalhes = { anterior: atual.status, novo: valor };
        } else if (acao === 'sinalizar') {
          if (atual.sinalizado === valor) return atual;
          data = { sinalizado: valor };
          detalhes = { sinalizado: valor };
        } else {
          if (!mesmoHash(versaoEsperada, versaoNotas(atual))) {
            const conflito = new Error(
              'As anotações foram alteradas por outra pessoa. Compare os textos antes de salvar novamente.',
            );
            conflito.status = 409;
            throw conflito;
          }
          if (atual.notasInternas === valor) return atual;
          data = { notasInternas: valor };
          detalhes = { alterados: ['notasInternas'] };
        }
        const envio = await tx.envio.update({ where: { id }, data });
        await tx.logAuditoria.create({
          data: { adminId, acao: `envio.${acao}`, entidade: 'Envio', entidadeId: id, detalhes },
        });
        return envio;
      },
      { isolationLevel: 'Serializable' },
    );
  } catch (erro) {
    if (erro.code === 'P2034') {
      const conflito = new Error(
        'O envio foi alterado por outra pessoa. Atualize e tente novamente.',
      );
      conflito.status = 409;
      throw conflito;
    }
    throw erro;
  }
}

// Quantos envios há por tipo e situação, com período opcional ({ gte, lt } sobre criadoEm).
export function contarPorTipoESituacao(periodo = {}) {
  return prisma.envio.groupBy({
    by: ['tipo', 'status'],
    where: Object.keys(periodo).length ? { criadoEm: periodo } : {},
    _count: { _all: true },
  });
}
