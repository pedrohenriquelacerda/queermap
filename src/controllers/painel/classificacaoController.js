import { prisma } from '../../db/prisma.js';
import * as auditoria from '../../services/auditoriaService.js';
import { slugUnico } from '../../utils/slug.js';
import { validar, texto, caixa, z } from '../../utils/validacao.js';

// Cores dos marcadores; cada chave fixa precisa de uma classe .marcador--<chave> no mapa.css.
const ONG = 'Cores da ONG Somos';
const SALVAS = 'Cores salvas';
const BANDEIRAS = 'Bandeiras do orgulho';
const LISAS = 'Cores lisas';

// Paleta do manual de identidade visual da Somos (2023).
export const CORES_ONG = [
  { valor: 'somos-roxo', texto: 'Roxo', grupo: ONG },
  { valor: 'somos-magenta', texto: 'Magenta', grupo: ONG },
  { valor: 'somos-turquesa', texto: 'Turquesa', grupo: ONG },
  { valor: 'somos-laranja', texto: 'Laranja', grupo: ONG },
  { valor: 'somos-amarelo', texto: 'Amarelo', grupo: ONG },
  { valor: 'somos-coral', texto: 'Coral', grupo: ONG },
  { valor: 'somos-vermelho', texto: 'Vermelho', grupo: ONG },
  { valor: 'somos-vermelho-rosado', texto: 'Vermelho-rosado', grupo: ONG },
  { valor: 'somos-framboesa', texto: 'Framboesa', grupo: ONG },
  { valor: 'somos-pink', texto: 'Pink', grupo: ONG },
  { valor: 'somos-rosa', texto: 'Rosa', grupo: ONG },
  { valor: 'somos-salmao', texto: 'Salmão', grupo: ONG },
  { valor: 'somos-terracota', texto: 'Terracota', grupo: ONG },
];

// Cores lisas antigas: continuam valendo nos tipos que já as usam, mas não são mais oferecidas.
export const CORES_ANTIGAS = [
  { valor: 'cor-roxo', texto: 'Roxo (ONG Somos)', grupo: LISAS },
  { valor: 'cor-rosa', texto: 'Rosa (ONG Somos)', grupo: LISAS },
  { valor: 'cor-turquesa', texto: 'Turquesa (ONG Somos)', grupo: LISAS },
  { valor: 'cor-vermelho', texto: 'Vermelho', grupo: LISAS },
  { valor: 'cor-vinho', texto: 'Vinho', grupo: LISAS },
  { valor: 'cor-coral', texto: 'Coral', grupo: LISAS },
  { valor: 'cor-laranja', texto: 'Laranja', grupo: LISAS },
  { valor: 'cor-mostarda', texto: 'Mostarda', grupo: LISAS },
  { valor: 'cor-amarelo', texto: 'Amarelo', grupo: LISAS },
  { valor: 'cor-verde-limao', texto: 'Verde-limão', grupo: LISAS },
  { valor: 'cor-verde', texto: 'Verde', grupo: LISAS },
  { valor: 'cor-esmeralda', texto: 'Esmeralda', grupo: LISAS },
  { valor: 'cor-verde-agua', texto: 'Verde-água', grupo: LISAS },
  { valor: 'cor-azul-claro', texto: 'Azul-claro', grupo: LISAS },
  { valor: 'cor-azul', texto: 'Azul', grupo: LISAS },
  { valor: 'cor-azul-marinho', texto: 'Azul-marinho', grupo: LISAS },
  { valor: 'cor-indigo', texto: 'Índigo', grupo: LISAS },
  { valor: 'cor-violeta', texto: 'Violeta', grupo: LISAS },
  { valor: 'cor-lilas', texto: 'Lilás', grupo: LISAS },
  { valor: 'cor-magenta', texto: 'Magenta', grupo: LISAS },
  { valor: 'cor-marrom', texto: 'Marrom', grupo: LISAS },
  { valor: 'cor-areia', texto: 'Areia', grupo: LISAS },
  { valor: 'cor-grafite', texto: 'Grafite', grupo: LISAS },
  { valor: 'cor-preto', texto: 'Preto', grupo: LISAS },
  { valor: 'cor-cinza', texto: 'Cinza', grupo: LISAS },
];

export const BANDEIRAS_ORGULHO = [
  { valor: 'arco-iris', texto: 'Arco-íris (LGBTQIA+)', grupo: BANDEIRAS },
  { valor: 'progresso', texto: 'Orgulho progresso', grupo: BANDEIRAS },
  { valor: 'trans', texto: 'Trans', grupo: BANDEIRAS },
  { valor: 'lesbica', texto: 'Lésbica', grupo: BANDEIRAS },
  { valor: 'gay', texto: 'Gay', grupo: BANDEIRAS },
  { valor: 'bissexual', texto: 'Bissexual', grupo: BANDEIRAS },
  { valor: 'pansexual', texto: 'Pansexual', grupo: BANDEIRAS },
  { valor: 'polissexual', texto: 'Polissexual', grupo: BANDEIRAS },
  { valor: 'omnissexual', texto: 'Omnissexual', grupo: BANDEIRAS },
  { valor: 'assexual', texto: 'Assexual', grupo: BANDEIRAS },
  { valor: 'aromantica', texto: 'Aromântica', grupo: BANDEIRAS },
  { valor: 'nao-binaria', texto: 'Não-binária', grupo: BANDEIRAS },
  { valor: 'genero-fluido', texto: 'Gênero fluido', grupo: BANDEIRAS },
  { valor: 'agenero', texto: 'Agênero', grupo: BANDEIRAS },
  { valor: 'genero-queer', texto: 'Gênero queer', grupo: BANDEIRAS },
  { valor: 'intersexo', texto: 'Intersexo', grupo: BANDEIRAS },
];

export const CORES = [...CORES_ONG, ...BANDEIRAS_ORGULHO, ...CORES_ANTIGAS];

// Cores prontas do pop-up de nova cor (a roda de cores cobre o resto).
const SUGESTOES_COR = [
  ['Vermelho', '#e53935'],
  ['Vermelho-escuro', '#b71c1c'],
  ['Laranja', '#fb8c00'],
  ['Âmbar', '#ffb300'],
  ['Amarelo', '#fdd835'],
  ['Lima', '#c0ca33'],
  ['Verde-claro', '#7cb342'],
  ['Verde', '#43a047'],
  ['Verde-escuro', '#1b5e20'],
  ['Verde-água', '#00897b'],
  ['Ciano', '#00acc1'],
  ['Azul-claro', '#039be5'],
  ['Azul', '#1e88e5'],
  ['Azul-escuro', '#0d47a1'],
  ['Índigo', '#3949ab'],
  ['Violeta', '#5e35b1'],
  ['Roxo', '#8e24aa'],
  ['Rosa', '#d81b60'],
  ['Rosa-claro', '#f06292'],
  ['Marrom', '#6d4c41'],
  ['Bege', '#a1887f'],
  ['Cinza', '#757575'],
  ['Grafite', '#455a64'],
  ['Preto', '#212121'],
].map(([nome, hex]) => ({ nome, hex }));

// Cor criada no seletor avançado: "hex-" seguido dos seis dígitos.
const CHAVE_HEX = /^hex-[0-9a-f]{6}$/;

const cor = z
  .string({ error: 'Escolha uma cor.' })
  .refine((v) => CORES.some((c) => c.valor === v) || CHAVE_HEX.test(v), 'Escolha uma cor.');

const esquemaCor = z.object({
  nome: texto('o nome da cor', 40),
  hex: z
    .string({ error: 'Escolha uma cor.' })
    .regex(/^#[0-9a-fA-F]{6}$/, 'Escolha uma cor.')
    .transform((v) => v.slice(1).toLowerCase()),
});

// Opções do seletor: cores da ONG, cores salvas e bandeiras, mais a cor atual se ela não estiver entre elas.
function opcoesCor(salvas, atual) {
  const opcoes = [
    ...CORES_ONG,
    ...salvas.map((s) => ({ valor: `hex-${s.hex}`, texto: s.nome, grupo: SALVAS })),
    ...BANDEIRAS_ORGULHO,
  ];
  if (atual && !opcoes.some((o) => o.valor === atual)) {
    const conhecida = CORES_ANTIGAS.find((c) => c.valor === atual);
    opcoes.unshift({
      valor: atual,
      texto: conhecida?.texto ?? 'Cor personalizada',
      grupo: 'Cor atual',
    });
  }
  return opcoes;
}

const esquemas = {
  categoria: z.object({
    nome: texto('o nome', 80),
    icone: cor,
    ordem: z.coerce.number().int().min(0).max(99).optional(),
    ativa: caixa(),
  }),
  caracteristica: z.object({
    nome: texto('o nome', 80),
    descricao: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((v) => v || null),
    ativa: caixa(),
  }),
};

const modelos = { categoria: prisma.categoria, caracteristica: prisma.caracteristica };
const nomes = { categoria: 'Tipo de serviço', caracteristica: 'Característica' };

export async function listar(req, res) {
  await renderizar(res, {});
}

export async function criar(req, res) {
  const tipo = req.params.tipo;
  const { dados, erros } = validar(esquemas[tipo], { ativa: 'on', ...req.body });
  if (erros)
    return renderizar(res.status(400), { [`erros_${tipo}`]: erros, [`novo_${tipo}`]: req.body });

  if (await modelos[tipo].findUnique({ where: { nome: dados.nome } })) {
    return renderizar(res.status(400), {
      [`erros_${tipo}`]: { nome: 'Já existe um item com este nome.' },
      [`novo_${tipo}`]: req.body,
    });
  }
  const slug = await slugUnico(dados.nome, async (s) =>
    Boolean(await modelos[tipo].findUnique({ where: { slug: s } })),
  );

  if (tipo === 'categoria' && (dados.ordem === undefined || dados.ordem === null)) {
    const maior = await prisma.categoria.aggregate({ _max: { ordem: true } });
    dados.ordem = (maior._max?.ordem ?? -1) + 1;
  }

  const item = await modelos[tipo].create({ data: { ...dados, slug } });
  esquecerCss();
  await auditoria.registrar(req, `${tipo}.criar`, tipo, item.id, { nome: item.nome });
  req.flash('sucesso', `${nomes[tipo]} “${item.nome}” criada.`);
  res.redirect('/painel/classificacao');
}

export async function salvar(req, res, next) {
  const tipo = req.params.tipo;
  const id = Number(req.params.id);
  const atual = await modelos[tipo].findUnique({ where: { id } });
  if (!atual) return next();

  const { dados, erros } = validar(esquemas[tipo], req.body);
  if (erros) {
    req.flash('erro', `Não foi possível salvar “${atual.nome}”: ${Object.values(erros)[0]}`);
    return res.redirect('/painel/classificacao');
  }
  const repetido = await modelos[tipo].findFirst({ where: { nome: dados.nome, id: { not: id } } });
  if (repetido) {
    req.flash('erro', `Já existe um item chamado “${dados.nome}”.`);
    return res.redirect('/painel/classificacao');
  }

  // O slug não muda: ele aparece nos links dos filtros do mapa (/?car=...).
  await modelos[tipo].update({ where: { id }, data: dados });
  esquecerCss();
  await auditoria.registrar(req, `${tipo}.atualizar`, tipo, id, {
    antes: atual.nome,
    depois: dados,
  });
  req.flash('sucesso', `“${dados.nome}” salvo.`);
  res.redirect('/painel/classificacao');
}

export async function mover(req, res, next) {
  const id = Number(req.params.id);
  const direcao = req.body.direcao;
  if (!['subir', 'descer'].includes(direcao)) {
    req.flash('erro', 'Direção inválida.');
    return res.redirect('/painel/classificacao');
  }

  const todas = await prisma.categoria.findMany({
    orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
  });

  const indice = todas.findIndex((c) => c.id === id);
  if (indice === -1) return next();

  const outroIndice = direcao === 'subir' ? indice - 1 : indice + 1;
  if (outroIndice < 0 || outroIndice >= todas.length) {
    return res.redirect('/painel/classificacao');
  }

  const reordenadas = [...todas];
  const item = reordenadas.splice(indice, 1)[0];
  reordenadas.splice(outroIndice, 0, item);

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < reordenadas.length; i++) {
      if (reordenadas[i].ordem !== i) {
        await tx.categoria.update({
          where: { id: reordenadas[i].id },
          data: { ordem: i },
        });
      }
    }
  });

  await auditoria.registrar(req, 'categoria.reordenar', 'categoria', id, {
    movido: item.nome,
    direcao,
  });

  req.flash('sucesso', `Ordem de “${item.nome}” alterada.`);
  res.redirect('/painel/classificacao');
}

export async function reordenar(req, res) {
  let ids = req.body.ordem;
  if (typeof ids === 'string') {
    try {
      ids = JSON.parse(ids);
    } catch {
      ids = ids.split(',').map((v) => Number(v.trim()));
    }
  }

  if (!Array.isArray(ids) || ids.length === 0 || !ids.every((n) => Number.isInteger(Number(n)))) {
    if (req.accepts('json') && !req.accepts('html')) {
      return res.status(400).json({ erro: 'Lista de IDs inválida.' });
    }
    req.flash('erro', 'Lista de ordenação inválida.');
    return res.redirect('/painel/classificacao');
  }

  const idsNumeros = ids.map(Number);

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < idsNumeros.length; i++) {
      await tx.categoria.updateMany({
        where: { id: idsNumeros[i] },
        data: { ordem: i },
      });
    }
  });

  await auditoria.registrar(req, 'categoria.reordenar', 'categoria', null, {
    novaOrdem: idsNumeros,
  });

  if (req.accepts('json') && !req.accepts('html')) {
    return res.json({ ok: true });
  }

  req.flash('sucesso', 'Ordem dos tipos de serviço salva.');
  res.redirect('/painel/classificacao');
}

// O pop-up de cores pede JSON para não recarregar a página; sem JavaScript, volta com aviso.
const querJson = (req) => req.accepts(['html', 'json']) === 'json';

function recusarCor(req, res, status, mensagem) {
  if (querJson(req)) return res.status(status).json({ erro: mensagem });
  req.flash('erro', mensagem);
  res.redirect('/painel/classificacao');
}

export async function salvarCor(req, res) {
  const { dados, erros } = validar(esquemaCor, req.body);
  if (erros) return recusarCor(req, res, 400, Object.values(erros)[0]);
  const existente = await prisma.corPersonalizada.findUnique({ where: { hex: dados.hex } });
  if (existente) {
    return recusarCor(req, res, 409, `Essa cor já está salva como “${existente.nome}”.`);
  }
  const salva = await prisma.corPersonalizada.create({ data: dados });
  esquecerCss();
  await auditoria.registrar(req, 'cor.criar', 'CorPersonalizada', salva.id, dados);
  if (querJson(req)) return res.status(201).json({ cor: salva });
  req.flash('sucesso', `Cor “${salva.nome}” salva.`);
  res.redirect('/painel/classificacao');
}

// Os tipos que usam a cor continuam com ela; só deixa de ser oferecida aos outros.
export async function excluirCor(req, res, next) {
  const id = Number(req.params.id);
  const atual = await prisma.corPersonalizada.findUnique({ where: { id } });
  if (!atual) return next();
  await prisma.corPersonalizada.delete({ where: { id } });
  esquecerCss();
  await auditoria.registrar(req, 'cor.excluir', 'CorPersonalizada', id, {
    nome: atual.nome,
    hex: atual.hex,
  });
  if (querJson(req)) return res.json({ ok: true });
  req.flash('sucesso', `Cor “${atual.nome}” removida das opções.`);
  res.redirect('/painel/classificacao');
}

let cssEmCache = null;
const esquecerCss = () => {
  cssEmCache = null;
};

// Regras CSS das cores do seletor avançado, salvas ou ainda em uso por algum tipo.
export async function cssCores(req, res) {
  cssEmCache ??= montarCss();
  try {
    res
      .type('text/css')
      .set('Cache-Control', 'no-cache')
      .send(await cssEmCache);
  } catch (erro) {
    cssEmCache = null;
    throw erro;
  }
}

async function montarCss() {
  const [salvas, emUso] = await Promise.all([
    prisma.corPersonalizada.findMany({ select: { hex: true } }),
    prisma.categoria.findMany({
      where: { icone: { startsWith: 'hex-' } },
      select: { icone: true },
    }),
  ]);
  const hexes = new Set(
    [...salvas.map((s) => s.hex), ...emUso.map((c) => c.icone.slice(4))].filter((h) =>
      /^[0-9a-f]{6}$/.test(h),
    ),
  );
  return [...hexes]
    .map((h) => `.marcador--hex-${h} { --cor-marcador: #${h}; --paradas-marcador: #${h}, #${h}; }`)
    .join('\n');
}

async function renderizar(res, extras) {
  const [categorias, caracteristicas, coresSalvas] = await Promise.all([
    prisma.categoria.findMany({
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      include: { _count: { select: { locais: true } } },
    }),
    prisma.caracteristica.findMany({
      orderBy: { nome: 'asc' },
      include: { _count: { select: { locais: true } } },
    }),
    prisma.corPersonalizada.findMany({ orderBy: { nome: 'asc' } }),
  ]);
  res.render('painel/classificacao', {
    title: 'Tipos e características',
    categorias,
    caracteristicas,
    coresSalvas,
    sugestoesCor: SUGESTOES_COR,
    opcoesCor: (atual) => opcoesCor(coresSalvas, atual),
    erros_categoria: {},
    erros_caracteristica: {},
    novo_categoria: { icone: 'somos-roxo' },
    novo_caracteristica: {},
    scripts: ['/js/reordenar-categorias.js', '/js/classificacao-cores.js'],
    ...extras,
  });
}
