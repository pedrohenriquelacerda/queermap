import { prisma } from '../db/prisma.js';
import { gerarCodigo, hashCodigo, mesmoHash } from '../utils/hash.js';

export const LIMITE_ENVIOS = 5;
export const JANELA_DIAS = 30;
export const VALIDADE_CODIGO_MIN = 15;
export const MAX_TENTATIVAS = 5;
// Teto de e-mails de código por dia no site todo, abaixo da cota diária do serviço de e-mail.
export const LIMITE_CODIGOS_DIA = 200;

const diasAtras = (dias) => new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

export async function atingiuLimite(emailHash) {
  const recentes = await prisma.registroEnvio.count({
    where: { emailHash, criadoEm: { gte: diasAtras(JANELA_DIAS) } },
  });
  return recentes >= LIMITE_ENVIOS;
}

// Conta mais um e-mail de código no dia; falso quando o teto do dia já foi atingido.
export async function reservarEmailDeCodigo(agora = new Date()) {
  const dia = inicioDoDia(agora);
  const { total } = await prisma.contadorDiario.upsert({
    where: { chave_dia: { chave: 'email-codigo', dia } },
    create: { chave: 'email-codigo', dia, total: 1 },
    update: { total: { increment: 1 } },
  });
  return total <= LIMITE_CODIGOS_DIA;
}

export async function criarVerificacao(emailHash) {
  const codigo = gerarCodigo();
  const verificacao = await prisma.verificacaoEmail.create({
    data: {
      emailHash,
      codigoHash: hashCodigo(emailHash, codigo),
      expiraEm: new Date(Date.now() + VALIDADE_CODIGO_MIN * 60 * 1000),
    },
  });
  return { verificacaoId: verificacao.id, codigo };
}

export async function conferirCodigo(verificacaoId, emailHash, codigo) {
  const v = await prisma.verificacaoEmail.findUnique({ where: { id: verificacaoId } });
  if (!v || v.emailHash !== emailHash || v.usadoEm) return 'invalido';
  if (v.expiraEm < new Date()) return 'expirado';
  if (v.tentativas >= MAX_TENTATIVAS) return 'tentativas';

  if (!mesmoHash(v.codigoHash, hashCodigo(emailHash, codigo))) {
    const { tentativas } = await prisma.verificacaoEmail.update({
      where: { id: v.id },
      data: { tentativas: { increment: 1 } },
    });
    return tentativas >= MAX_TENTATIVAS ? 'tentativas' : 'incorreto';
  }

  await prisma.verificacaoEmail.update({ where: { id: v.id }, data: { usadoEm: new Date() } });
  return null;
}

const inicioDoDia = (data = new Date()) =>
  new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));

// Grava o envio e o registro do limite, que tem id aleatório e só a data para não identificar quem enviou.
export function registrar(dados, emailHash) {
  return prisma.$transaction([
    prisma.envio.create({ data: dados }),
    prisma.registroEnvio.create({ data: { emailHash, criadoEm: inicioDoDia() } }),
  ]);
}

export function categoriasParaSelecao() {
  return prisma.categoria.findMany({
    where: { ativa: true },
    select: { id: true, nome: true },
    orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
  });
}

export function locaisParaSelecao() {
  return prisma.local.findMany({
    where: { publicado: true, arquivadoEm: null },
    select: { id: true, nome: true, slug: true, bairro: true },
    orderBy: { nome: 'asc' },
  });
}
