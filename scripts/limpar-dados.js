import { limparDadosVencidos } from '../src/services/limpezaService.js';
import { prisma } from '../src/db/prisma.js';

try {
  const { verificacoes, registros } = await limparDadosVencidos();
  console.log(
    `Apagados: ${verificacoes} código(s) de confirmação e ${registros} registro(s) de limite.`,
  );
} catch (erro) {
  console.error(`Limpeza falhou (${erro.code ?? erro.name}).`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
