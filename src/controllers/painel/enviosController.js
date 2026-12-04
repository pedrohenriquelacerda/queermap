import * as service from '../../services/enviosPainelService.js';
import { z } from '../../utils/validacao.js';

const situacao = z
  .object({ status: z.enum(service.STATUS), versaoSituacao: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
export const ROTULOS = {
  NOVO: 'Novo',
  EM_ANALISE: 'Em análise',
  RESOLVIDO: 'Resolvido',
  ARQUIVADO: 'Arquivado',
};
// Cor fixa de cada situação (classe etiqueta--*).
export const CORES = {
  NOVO: 'destaque',
  EM_ANALISE: 'aviso',
  RESOLVIDO: 'sucesso',
  ARQUIVADO: 'neutra',
};
// Próximos passos de cada situação, com a ação principal primeiro.
export const ACOES = {
  NOVO: [
    { status: 'EM_ANALISE', texto: 'Começar análise' },
    { status: 'ARQUIVADO', texto: 'Arquivar' },
  ],
  EM_ANALISE: [
    { status: 'RESOLVIDO', texto: 'Marcar como resolvido' },
    { status: 'ARQUIVADO', texto: 'Arquivar' },
  ],
  RESOLVIDO: [{ status: 'EM_ANALISE', texto: 'Reabrir' }],
  ARQUIVADO: [{ status: 'EM_ANALISE', texto: 'Reabrir' }],
};
export const TIPOS = {
  SUGESTAO_LOCAL: 'Sugestão de local',
  ELOGIO: 'Elogio',
  RECLAMACAO: 'Reclamação',
  DISCRIMINACAO: 'Discriminação',
};
const marcado = z.literal('1').optional().transform(Boolean);
const filtros = z.object({
  tipo: z.enum(service.TIPOS).optional(),
  status: z.enum(service.STATUS).optional(),
  ordem: z.enum(['recentes', 'antigos']).default('recentes'),
  naoLidos: marcado,
  sinalizados: marcado,
  pagina: z.coerce.number().int().min(1).max(10000).default(1),
});
const notas = z
  .object({
    notasInternas: z.string().trim().max(5000),
    versaoNotas: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

function lerFiltros(query) {
  return filtros.safeParse({
    tipo: query.tipo || undefined,
    status: query.status || undefined,
    ordem: query.ordem || undefined,
    naoLidos: query.naoLidos || undefined,
    sinalizados: query.sinalizados || undefined,
    pagina: query.pagina ?? 1,
  });
}

function filtrosDoDetalhe(query) {
  const resultado = lerFiltros(query);
  return resultado.success ? resultado.data : { pagina: 1 };
}

function parametros({ tipo, status, ordem, naoLidos, sinalizados } = {}) {
  const params = new URLSearchParams();
  if (tipo) params.set('tipo', tipo);
  if (status) params.set('status', status);
  if (ordem === 'antigos') params.set('ordem', ordem);
  if (naoLidos) params.set('naoLidos', '1');
  if (sinalizados) params.set('sinalizados', '1');
  return params;
}

function consulta(filtrosLista = {}) {
  const params = parametros(filtrosLista);
  if (filtrosLista.pagina > 1) params.set('pagina', String(filtrosLista.pagina));
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

export async function listar(req, res) {
  const resultado = lerFiltros(req.query);
  if (!resultado.success) return res.status(400).json({ erro: 'Filtros inválidos.' });
  const atual = resultado.data;
  const encontrados = await service.listar(atual);
  const envios = encontrados.slice(0, 50);
  const proxima = encontrados.length > 50;
  if (querJson(req)) return res.json({ envios, pagina: atual.pagina, proxima });
  const contagens = await service.contarPorSituacao(atual);
  const urlPagina = (pagina) =>
    `?${new URLSearchParams([['pagina', String(pagina)], ...parametros(atual)])}`;
  res.render('painel/envios/lista', {
    title: 'Envios',
    envios,
    filtros: atual,
    contagens,
    proxima,
    urlPagina,
    consulta: (mudancas) => consulta({ ...atual, pagina: 1, ...mudancas }),
    detalhe: consulta(atual),
    tipos: TIPOS,
    situacoes: ROTULOS,
    cores: CORES,
    scripts: ['/js/filtros-painel.js'],
  });
}

async function renderizarDetalhe(req, res, envio, extras = {}) {
  const filtrosLista = filtrosDoDetalhe(req.query);
  const vizinhos = await service.vizinhos(envio, filtrosLista);
  res.render('painel/envios/mostrar', {
    title: `Envio #${envio.id}`,
    envio: protegerContato(envio),
    vizinhos,
    filtrosLista,
    detalhe: consulta(filtrosLista),
    navegar: consulta({ ...filtrosLista, pagina: 1 }),
    tipos: TIPOS,
    situacoes: ROTULOS,
    cores: CORES,
    acoes: ACOES[envio.status],
    ...extras,
  });
}

export async function mostrar(req, res) {
  const id = Number(req.params.id);
  if (req.method === 'HEAD') {
    const envio = await service.buscar(id);
    return res.status(envio ? 200 : 404).end();
  }
  if (querJson(req)) return responder(req, res, await service.buscar(id));
  const lido = await service.alterar(id, req.admin.id, 'ler');
  if (!lido) return res.status(404).json({ erro: 'Envio não encontrado.' });
  await renderizarDetalhe(req, res, await service.buscar(id));
}

export async function ler(req, res) {
  responder(req, res, await service.alterar(Number(req.params.id), req.admin.id, 'ler'));
}

const sinalizacao = z.object({ sinalizado: z.enum(['true', 'false']) }).strict();

export async function sinalizar(req, res) {
  const resultado = sinalizacao.safeParse(req.body);
  if (!resultado.success) return res.status(400).json({ erro: 'Sinalização inválida.' });
  const sinalizado = resultado.data.sinalizado === 'true';
  responder(
    req,
    res,
    await service.alterar(Number(req.params.id), req.admin.id, 'sinalizar', sinalizado),
  );
}

export async function mudarSituacao(req, res) {
  const resultado = situacao.safeParse(req.body);
  if (!resultado.success) return res.status(400).json({ erro: 'Situação inválida.' });
  const id = Number(req.params.id);
  try {
    responder(
      req,
      res,
      await service.alterar(
        id,
        req.admin.id,
        'situacao',
        resultado.data.status,
        resultado.data.versaoSituacao,
      ),
    );
  } catch (erro) {
    if (erro.status !== 409) throw erro;
    const atual = await service.buscar(id);
    if (!atual) return res.status(404).json({ erro: 'Envio não encontrado.' });
    res.status(409);
    if (querJson(req))
      return res.json({
        erro: erro.message,
        situacaoDigitada: resultado.data.status,
        envio: protegerContato(atual),
      });
    await renderizarDetalhe(req, res, atual, {
      conflitoSituacao: erro.message,
      situacaoDigitada: resultado.data.status,
    });
  }
}

export async function anotar(req, res) {
  const resultado = notas.safeParse(req.body);
  if (!resultado.success) {
    return res.status(400).json({ erro: 'Informe uma anotação de até 5.000 caracteres.' });
  }
  const id = Number(req.params.id);
  try {
    responder(
      req,
      res,
      await service.alterar(
        id,
        req.admin.id,
        'anotar',
        resultado.data.notasInternas || null,
        resultado.data.versaoNotas,
      ),
    );
  } catch (erro) {
    if (erro.status !== 409) throw erro;
    const atual = await service.buscar(id);
    if (!atual) return res.status(404).json({ erro: 'Envio não encontrado.' });
    res.status(409);
    if (querJson(req)) {
      return res.json({
        erro: erro.message,
        notasDigitadas: resultado.data.notasInternas,
        envio: protegerContato(atual),
      });
    }
    await renderizarDetalhe(req, res, atual, {
      conflitoNotas: erro.message,
      notasDigitadas: resultado.data.notasInternas,
    });
  }
}

function querJson(req) {
  return req.accepts(['html', 'json']) === 'json';
}

function protegerContato(envio) {
  return (
    envio && {
      ...envio,
      emailContato: envio.desejaContato ? envio.emailContato : null,
      versaoNotas: service.versaoNotas(envio),
      versaoSituacao: service.versaoSituacao(envio),
    }
  );
}

function responder(req, res, envio) {
  if (!envio) return res.status(404).json({ erro: 'Envio não encontrado.' });
  if (querJson(req)) return res.json({ envio: protegerContato(envio) });
  req.flash('sucesso', 'Envio atualizado.');
  res.redirect(`/painel/envios/${envio.id}${consulta(filtrosDoDetalhe(req.query))}`);
}
