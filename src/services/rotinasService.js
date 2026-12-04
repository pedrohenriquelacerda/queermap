import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { enviarEmail } from './emailService.js';

const HORA = 60 * 60 * 1000;
const RESUMO = 'resumo-diario';
const INTERVALO_RESUMO_HORAS = 20;

const ROTULOS_TIPO = {
  SUGESTAO_LOCAL: 'Sugestões de local',
  ELOGIO: 'Elogios',
  RECLAMACAO: 'Reclamações',
  DISCRIMINACAO: 'Relatos de discriminação',
};

async function reservarResumo(agora) {
  const limite = new Date(agora.getTime() - INTERVALO_RESUMO_HORAS * HORA);
  const anterior = await prisma.rotinaExecucao.findUnique({ where: { nome: RESUMO } });
  if (!anterior) {
    try {
      await prisma.rotinaExecucao.create({ data: { nome: RESUMO, executadaEm: agora } });
      return { desde: new Date(agora.getTime() - 24 * HORA) };
    } catch (erro) {
      if (erro.code === 'P2002') return null;
      throw erro;
    }
  }
  const { count } = await prisma.rotinaExecucao.updateMany({
    where: { nome: RESUMO, executadaEm: { lte: limite } },
    data: { executadaEm: agora },
  });
  return count ? { desde: anterior.executadaEm } : null;
}

function textoResumo(porTipo, total, pendentes) {
  const linhas = porTipo.map(
    ({ tipo, _count }) => `- ${ROTULOS_TIPO[tipo] ?? tipo}: ${_count._all}`,
  );
  return [
    `Chegaram ${total} ${total === 1 ? 'envio novo' : 'envios novos'} ao Mapa SerQueer desde o último resumo:`,
    '',
    ...linhas,
    '',
    `Envios aguardando moderação no total: ${pendentes}.`,
    '',
    `Para ler e moderar, acesse o painel: ${env.siteUrl}/painel/envios?status=NOVO`,
    '',
    'Por privacidade, este e-mail não traz o conteúdo dos relatos.',
  ].join('\n');
}

// Manda à equipe da ONG a contagem dos envios novos, só quando houve algum, no máximo uma vez por dia.
export async function enviarResumoDiario(agora = new Date()) {
  const reserva = await reservarResumo(agora);
  if (!reserva) return { enviado: false, motivo: 'já enviado nas últimas horas' };

  const porTipo = await prisma.envio.groupBy({
    by: ['tipo'],
    where: { criadoEm: { gt: reserva.desde, lte: agora } },
    _count: { _all: true },
  });
  const total = porTipo.reduce((soma, g) => soma + g._count._all, 0);
  if (total === 0) return { enviado: false, motivo: 'nenhum envio novo' };

  const [pendentes, equipe] = await Promise.all([
    prisma.envio.count({ where: { status: 'NOVO' } }),
    prisma.admin.findMany({
      where: { papel: 'ADMIN', ativo: true, precisaTrocarSenha: false },
      select: { email: true },
    }),
  ]);
  const assunto = `Mapa SerQueer: ${total} ${total === 1 ? 'envio novo' : 'envios novos'}`;
  const texto = textoResumo(porTipo, total, pendentes);
  try {
    for (const { email } of equipe) await enviarEmail({ para: email, assunto, texto });
  } catch (erro) {
    await prisma.rotinaExecucao.update({
      where: { nome: RESUMO },
      data: { executadaEm: reserva.desde },
    });
    throw erro;
  }
  return { enviado: true, novos: total, destinatarios: equipe.length };
}

// Tenta o resumo ao iniciar e a cada poucas horas; ele mesmo garante que sai no máximo uma vez por dia.
export function agendarResumoDiario({ intervaloHoras = 6 } = {}) {
  const executar = async () => {
    try {
      const resultado = await enviarResumoDiario();
      if (resultado.enviado)
        console.info(`Resumo diário enviado: ${resultado.novos} envio(s) novo(s).`);
    } catch (erro) {
      console.error(`Resumo diário falhou (${erro.code ?? erro.name}).`);
    }
  };
  executar();
  const temporizador = setInterval(executar, intervaloHoras * HORA);
  temporizador.unref();
  return () => clearInterval(temporizador);
}
