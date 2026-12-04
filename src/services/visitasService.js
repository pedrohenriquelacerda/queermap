import { prisma } from '../db/prisma.js';

// Um visualizador novo no mês: soma 1 no contador (atômico, sem corrida entre acessos).
export function registrar({ ano, mes }) {
  return prisma.visitaMensal.upsert({
    where: { ano_mes: { ano, mes } },
    create: { ano, mes, total: 1 },
    update: { total: { increment: 1 } },
  });
}

// Cada mês de "de" até "ate" (inclusive), com zero nos meses sem registro.
export async function entreMeses(de, ate) {
  const linhas = await prisma.visitaMensal.findMany({
    where: { ano: { gte: de.ano, lte: ate.ano } },
    select: { ano: true, mes: true, total: true },
  });
  const meses = [];
  for (let { ano, mes } = de; ano < ate.ano || (ano === ate.ano && mes <= ate.mes);) {
    const total = linhas.find((l) => l.ano === ano && l.mes === mes)?.total ?? 0;
    meses.push({ ano, mes, total });
    [ano, mes] = mes === 12 ? [ano + 1, 1] : [ano, mes + 1];
  }
  return meses;
}

// Anos com registro, do mais novo ao mais antigo; o ano atual sempre aparece.
export async function anosComRegistro(anoAtual) {
  const linhas = await prisma.visitaMensal.findMany({
    distinct: ['ano'],
    select: { ano: true },
  });
  return [...new Set([anoAtual, ...linhas.map((l) => l.ano)])].sort((a, b) => b - a);
}
