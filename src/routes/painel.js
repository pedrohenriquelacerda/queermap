import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { exigirLogin, exigirPapelAdmin } from '../middlewares/auth.js';
import { flash } from '../middlewares/flash.js';
import * as sessao from '../controllers/painel/sessaoController.js';
import * as doisFatores from '../controllers/painel/doisFatoresController.js';
import * as conta from '../controllers/painel/contaController.js';
import * as inicio from '../controllers/painel/inicioController.js';
import * as pessoas from '../controllers/painel/pessoasController.js';
import * as locais from '../controllers/painel/locaisController.js';
import * as classificacao from '../controllers/painel/classificacaoController.js';
import * as canaisDenuncia from '../controllers/painel/canaisDenunciaController.js';
import * as paginas from '../controllers/painel/paginasController.js';
import * as auditoria from '../controllers/painel/auditoriaController.js';
import * as metricas from '../controllers/painel/metricasController.js';
import * as envios from '../controllers/painel/enviosController.js';

const QUINZE_MINUTOS = 15 * 60 * 1000;

const soNumeros = (req, res, next, valor) => (/^\d+$/.test(valor) ? next() : next('router'));

const idLocal = (req, res, next, valor) => {
  const id = Number(valor);
  if (!/^[1-9]\d*$/.test(valor) || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return next(Object.assign(new Error('Identificador inválido.'), { status: 400 }));
  }
  next();
};

const corpoLocal = (req, res, next) => {
  const corpo = req.body;
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return next(Object.assign(new Error('Informe os dados da requisição.'), { status: 400 }));
  }
  const valido = Object.entries(corpo).every(
    ([campo, valor]) =>
      typeof valor === 'string' ||
      (['categoriaId', 'latitude', 'longitude'].includes(campo) &&
        typeof valor === 'number' &&
        Number.isFinite(valor)) ||
      (campo === 'caracteristicas' &&
        Array.isArray(valor) &&
        valor.every((v) => typeof v === 'string')),
  );
  if (!valido)
    return next(Object.assign(new Error('Formato dos campos inválido.'), { status: 400 }));
  next();
};

// Tentativas de login: só as que falham contam.
const opcoesLimite = {
  windowMs: QUINZE_MINUTOS,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: sessao.muitasTentativas,
};

const limitePorConta = rateLimit({
  ...opcoesLimite,
  limit: 5,
  keyGenerator: (req) => {
    const email = req.path.startsWith('/entrar/2fa')
      ? req.session?.pendente?.email
      : req.body?.email;
    return `${ipKeyGenerator(req.ip)}|${String(email ?? '')
      .trim()
      .toLowerCase()}`;
  },
});
const limitePorIp = rateLimit({ ...opcoesLimite, limit: 30 });

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.locals.painel = true;
  next();
});
router.use(flash);

router.get('/entrar', sessao.formulario);
router.post('/entrar', limitePorIp, limitePorConta, sessao.entrar);
router.get('/entrar/2fa', doisFatores.formulario);
router.post('/entrar/2fa', limitePorIp, limitePorConta, doisFatores.verificar);
router.get('/entrar/2fa/ativar', doisFatores.ativarFormulario);
router.post('/entrar/2fa/ativar', limitePorIp, limitePorConta, doisFatores.ativar);

router.use(exigirLogin);

router.get('/', inicio.inicio);
router.post('/sair', sessao.sair);
router.get('/conta', conta.formulario);
router.post('/conta', conta.trocarSenha);

const rotasPessoas = Router();
rotasPessoas.use(exigirPapelAdmin);
rotasPessoas.param('id', soNumeros);
rotasPessoas.get('/', pessoas.listar);
rotasPessoas.get('/nova', pessoas.nova);
rotasPessoas.post('/', pessoas.criar);
rotasPessoas.get('/:id', pessoas.editar);
rotasPessoas.post('/:id', pessoas.salvar);
rotasPessoas.post('/:id/senha', pessoas.redefinirSenha);
rotasPessoas.post('/:id/2fa', pessoas.redefinirDoisFatores);
rotasPessoas.post('/:id/excluir', pessoas.excluir);
router.use('/pessoas', rotasPessoas);

router.get('/metricas', metricas.metricas);
router.get('/auditoria', exigirPapelAdmin, auditoria.listar);

const rotasLocais = Router();
rotasLocais.param('id', idLocal);
rotasLocais.get('/', locais.listar);
rotasLocais.get('/novo', locais.novo);
rotasLocais.get('/geocodificar', locais.geocodificar);
rotasLocais.get('/endereco', locais.enderecoDaPosicao);
rotasLocais.post('/', corpoLocal, locais.criar);
rotasLocais.get('/:id', locais.editar);
rotasLocais.post('/:id', corpoLocal, locais.salvar);
rotasLocais.get('/:id/excluir', exigirPapelAdmin, locais.confirmarExclusao);
rotasLocais.post('/:id/apagar', exigirPapelAdmin, corpoLocal, locais.apagar);
rotasLocais.post('/:id/:acao', locais.mudarSituacao);
router.use('/locais', rotasLocais);

const rotasEnvios = Router();
rotasEnvios.use((req, res, next) => {
  if (['ADMIN', 'EDITOR'].includes(req.admin.papel)) return next();
  next(Object.assign(new Error('Acesso restrito à equipe.'), { status: 403 }));
});
rotasEnvios.param('id', idLocal);
rotasEnvios.get('/', envios.listar);
rotasEnvios.get('/:id', envios.mostrar);
rotasEnvios.post('/:id/ler', envios.ler);
rotasEnvios.post('/:id/situacao', envios.mudarSituacao);
rotasEnvios.post('/:id/notas', envios.anotar);
rotasEnvios.post('/:id/sinalizar', envios.sinalizar);
router.use('/envios', rotasEnvios);

const rotasClassificacao = Router();
rotasClassificacao.use(exigirPapelAdmin);
rotasClassificacao.param('id', soNumeros);
rotasClassificacao.param('tipo', (req, res, next, tipo) =>
  ['categoria', 'caracteristica'].includes(tipo) ? next() : next('router'),
);
rotasClassificacao.get('/', classificacao.listar);
rotasClassificacao.post('/categoria/reordenar', classificacao.reordenar);
rotasClassificacao.post('/categoria/:id/mover', classificacao.mover);
rotasClassificacao.post('/cores', classificacao.salvarCor);
rotasClassificacao.post('/cores/:id/excluir', classificacao.excluirCor);
rotasClassificacao.post('/:tipo', classificacao.criar);
rotasClassificacao.post('/:tipo/:id', classificacao.salvar);
router.use('/classificacao', rotasClassificacao);

const rotasCanaisDenuncia = Router();
rotasCanaisDenuncia.use(exigirPapelAdmin);
rotasCanaisDenuncia.param('id', soNumeros);
rotasCanaisDenuncia.get('/', canaisDenuncia.listar);
rotasCanaisDenuncia.post('/', canaisDenuncia.criar);
rotasCanaisDenuncia.post('/:id', canaisDenuncia.salvar);
router.use('/canais-denuncia', rotasCanaisDenuncia);

router.get('/paginas/:slug', exigirPapelAdmin, paginas.editar);
router.post('/paginas/:slug', exigirPapelAdmin, paginas.salvar);

export default router;
