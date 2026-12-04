import * as canaisDenuncia from '../../services/canaisDenunciaService.js';
import * as auditoria from '../../services/auditoriaService.js';
import { urlSegura } from '../../utils/formatadores.js';
import { validar, texto, caixa, z } from '../../utils/validacao.js';

export const GRUPOS = { DENUNCIA: 'Canais de denúncia', APOIO_EMOCIONAL: 'Apoio emocional' };

const esquema = z.object({
  grupo: z.enum(Object.keys(GRUPOS), { error: 'Escolha a seção do canal.' }),
  nome: texto('o nome', 120),
  descricao: texto('a descrição', 500),
  telefone: texto('o telefone', 40).refine(
    (v) => (v.match(/\d/g) ?? []).length >= 3,
    'Informe um telefone válido.',
  ),
  link: texto('o link', 500)
    .transform((v) => urlSegura(v))
    .refine(Boolean, 'Use um link http:// ou https:// válido.'),
  ordem: z.coerce
    .number({ error: 'Use um número de 1 a 99.' })
    .int('Use um número de 1 a 99.')
    .min(1, 'Use um número de 1 a 99.')
    .max(99, 'Use um número de 1 a 99.'),
  ativo: caixa(),
});

const NOVO = { grupo: '', nome: '', descricao: '', telefone: '', link: '', ordem: 1, ativo: true };

const dadosAuditoria = ({ grupo, nome, descricao, telefone, link, ordem, ativo }) => ({
  grupo,
  nome,
  descricao,
  telefone,
  link,
  ordem,
  ativo,
});

export async function listar(req, res) {
  const canais = await canaisDenuncia.listarTodos();
  if (req.query.novo !== undefined) {
    const valores = { ...NOVO, ordem: canais.length + 1 };
    return renderizar(res, canais, { emEdicao: { id: null, valores, erros: {} } });
  }
  const id = /^[1-9]\d{0,9}$/.test(req.query.canal ?? '') ? Number(req.query.canal) : null;
  const canal = id && canais.find((c) => c.id === id);
  renderizar(res, canais, { emEdicao: canal ? { id, valores: canal, erros: {} } : null });
}

export async function criar(req, res) {
  const { dados, erros } = validar(esquema, req.body);
  if (erros) {
    return renderizar(res.status(400), await canaisDenuncia.listarTodos(), {
      emEdicao: { id: null, valores: { ...req.body, ativo: req.body.ativo === 'on' }, erros },
    });
  }
  const canal = await canaisDenuncia.criar(dados);
  await auditoria.registrar(req, 'canal_denuncia.criar', 'CanalDenuncia', canal.id, {
    depois: dadosAuditoria(dados),
  });
  req.flash('sucesso', `“${dados.nome}” cadastrado.`);
  res.redirect(`/painel/canais-denuncia?canal=${canal.id}`);
}

export async function salvar(req, res, next) {
  const id = Number(req.params.id);
  const atual = await canaisDenuncia.buscar(id);
  if (!atual) return next();

  const { dados, erros } = validar(esquema, req.body);
  if (erros) {
    return renderizar(res.status(400), await canaisDenuncia.listarTodos(), {
      emEdicao: { id, valores: { ...req.body, ativo: req.body.ativo === 'on' }, erros },
    });
  }

  await canaisDenuncia.atualizar(id, dados);
  await auditoria.registrar(req, 'canal_denuncia.atualizar', 'CanalDenuncia', id, {
    antes: dadosAuditoria(atual),
    depois: dadosAuditoria(dados),
  });
  req.flash('sucesso', `“${dados.nome}” salvo.`);
  res.redirect(`/painel/canais-denuncia?canal=${id}`);
}

function renderizar(res, canais, { emEdicao = null } = {}) {
  res.render('painel/canais-denuncia', {
    title: 'Canais de denúncia',
    canais,
    emEdicao,
    grupos: GRUPOS,
    scripts: ['/js/filtros-painel.js'],
  });
}
