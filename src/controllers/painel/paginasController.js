import * as paginas from '../../services/paginasService.js';
import * as auditoria from '../../services/auditoriaService.js';
import { validar, texto, z } from '../../utils/validacao.js';

const esquema = z.object({
  conteudo: texto('o texto da página', 20000),
  versao: z.string().max(40).default(''),
});

export async function editar(req, res, next) {
  const { slug } = req.params;
  if (!Object.hasOwn(paginas.PAGINAS, slug)) return next();
  const pagina = await paginas.buscar(slug);
  renderizar(res, slug, { conteudo: pagina.conteudo, versao: paginas.versao(pagina) });
}

export async function salvar(req, res, next) {
  const { slug } = req.params;
  if (!Object.hasOwn(paginas.PAGINAS, slug)) return next();

  const { dados, erros } = validar(esquema, req.body);
  if (erros) return renderizar(res.status(400), slug, req.body, { erros });

  const resultado = await paginas.salvar(slug, dados.conteudo, dados.versao);
  if (resultado.conflito) {
    return renderizar(
      res.status(409),
      slug,
      { conteudo: dados.conteudo, versao: paginas.versao(resultado.atual) },
      { conflito: true },
    );
  }
  await auditoria.registrar(req, 'pagina.atualizar', 'Pagina', null, {
    pagina: slug,
    antes: resultado.antes,
    depois: dados.conteudo,
  });
  req.flash('sucesso', `Página “${paginas.PAGINAS[slug].rotulo}” salva.`);
  res.redirect(`/painel/paginas/${slug}`);
}

function renderizar(res, slug, valores, { erros = {}, conflito = false } = {}) {
  res.render('painel/pagina', {
    title: `Página ${paginas.PAGINAS[slug].rotulo}`,
    slug,
    pagina: paginas.PAGINAS[slug],
    valores,
    erros,
    conflito,
  });
}
