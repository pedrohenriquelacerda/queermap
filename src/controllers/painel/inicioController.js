import { prisma } from '../../db/prisma.js';
import * as visitas from '../../services/visitasService.js';
import * as enviosService from '../../services/enviosPainelService.js';
import { TIPOS, ROTULOS } from './enviosController.js';
import { anoMesBrasilia, dataValida, fimDoDia } from '../../utils/periodo.js';
import * as fmt from '../../utils/formatadores.js';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const SITUACAO_NO_DETALHE = {
  NOVO: ['novo', 'novos'],
  EM_ANALISE: ['em análise', 'em análise'],
  RESOLVIDO: ['resolvido', 'resolvidos'],
  ARQUIVADO: ['arquivado', 'arquivados'],
};

const filtrosInvalidos = () => Object.assign(new Error('Filtros inválidos.'), { status: 400 });

export async function inicio(req, res, next) {
  const [publicados, rascunhos, enviosNovos] = await Promise.all([
    prisma.local.count({ where: { publicado: true, arquivadoEm: null } }),
    prisma.local.count({ where: { publicado: false, arquivadoEm: null } }),
    prisma.envio.count({ where: { status: 'NOVO' } }),
  ]);
  const dados = { title: 'Painel', publicados, rascunhos, enviosNovos, metricas: null };

  if (req.admin.papel === 'ADMIN') {
    const metricas = await carregarMetricas(req.query);
    if (!metricas) return next(filtrosInvalidos());
    Object.assign(dados, { metricas, scripts: ['/js/filtros-painel.js'] });
  }
  res.render('painel/inicio', dados);
}

// Métricas só para administração: visitantes por mês e envios por tipo e situação.
async function carregarMetricas(query) {
  if (
    ['ano', 'inicio', 'fim'].some((c) => query[c] !== undefined && typeof query[c] !== 'string')
  ) {
    return null;
  }
  const agora = anoMesBrasilia();
  const inicio = query.inicio ?? '';
  const fim = query.fim ?? '';
  const anoTexto = query.ano || String(agora.ano);
  const ano = Number(anoTexto);
  const dataInicio = dataValida(inicio);
  const dataFim = dataValida(fim);
  if (
    !/^\d{4}$/.test(anoTexto) ||
    ano < 2020 ||
    ano > agora.ano + 1 ||
    (inicio && !dataInicio) ||
    (fim && !dataFim) ||
    (dataInicio && dataFim && dataInicio > dataFim)
  ) {
    return null;
  }

  const porDatas = Boolean(dataInicio || dataFim);
  const de = porDatas
    ? (dataInicio ?? dataValida(`${anoMesBrasilia(dataFim).ano}-01-01`))
    : dataValida(`${ano}-01-01`);
  const ate = porDatas
    ? dataFim
      ? fimDoDia(dataFim)
      : new Date()
    : dataValida(`${ano + 1}-01-01`);
  const primeiroMes = anoMesBrasilia(de);
  const ultimoMes = anoMesBrasilia(new Date(ate.getTime() - 1));

  const [meses, [doMesAtual], anos, grupos] = await Promise.all([
    visitas.entreMeses(primeiroMes, ultimoMes),
    visitas.entreMeses(agora, agora),
    visitas.anosComRegistro(agora.ano),
    enviosService.contarPorTipoESituacao({ gte: de, lt: ate }),
  ]);

  const situacoes = Object.keys(ROTULOS);
  const envios = Object.keys(TIPOS).map((tipo) => {
    const porSituacao = Object.fromEntries(
      situacoes.map((s) => [
        s,
        grupos.find((g) => g.tipo === tipo && g.status === s)?._count._all ?? 0,
      ]),
    );
    const total = Object.values(porSituacao).reduce((soma, n) => soma + n, 0);
    const detalhe = situacoes
      .filter((s) => porSituacao[s] > 0)
      .map((s) => `${porSituacao[s]} ${SITUACAO_NO_DETALHE[s][porSituacao[s] === 1 ? 0 : 1]}`)
      .join(' · ');
    return { tipo, rotulo: TIPOS[tipo], total, detalhe };
  });
  const maiorTipo = Math.max(1, ...envios.map((e) => e.total));
  const maiorMes = Math.max(1, ...meses.map((m) => m.total));
  const variosAnos = primeiroMes.ano !== ultimoMes.ano;

  return {
    ano,
    anos: anos.includes(ano) ? anos : [ano, ...anos].sort((a, b) => b - a),
    porDatas,
    periodo: porDatas
      ? `de ${fmt.data(de)} a ${fmt.data(new Date(ate.getTime() - 1))}`
      : `em ${ano}`,
    mesAtual: { nome: MESES_EXTENSO[agora.mes - 1], total: doMesAtual?.total ?? 0 },
    visitasPorMes: meses.map((m) => ({
      ...m,
      nome: variosAnos ? `${MESES[m.mes - 1]}/${String(m.ano).slice(2)}` : MESES[m.mes - 1],
      nomeExtenso: `${MESES_EXTENSO[m.mes - 1]} de ${m.ano}`,
      proporcao: Math.round((m.total / maiorMes) * 100),
    })),
    visitasTotal: meses.reduce((soma, m) => soma + m.total, 0),
    envios: envios.map((e) => ({ ...e, proporcao: Math.round((e.total / maiorTipo) * 100) })),
    enviosTotal: envios.reduce((soma, e) => soma + e.total, 0),
    filtros: { ano: String(ano), inicio, fim },
    filtrado: Boolean(porDatas || ano !== agora.ano),
  };
}
