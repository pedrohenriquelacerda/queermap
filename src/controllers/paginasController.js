import * as canaisDenuncia from '../services/canaisDenunciaService.js';
import * as paginas from '../services/paginasService.js';
import { textoParaHtml } from '../utils/textoPagina.js';

export async function sobre(req, res) {
  const pagina = await paginas.buscar('sobre');
  res.render('paginas/sobre', {
    title: 'Sobre',
    descricao: 'O que é o Mapa SerQueer, o que está no mapa e como os locais são validados.',
    titulo: paginas.PAGINAS.sobre.titulo,
    html: textoParaHtml(pagina.conteudo),
  });
}

export async function canais(req, res) {
  const canais = await canaisDenuncia.listarAtivos();
  res.render('paginas/canais', {
    title: 'Canais de denúncia',
    descricao:
      'Onde denunciar discriminação e LGBTfobia: Disque 100, Delegacia de Combate à Intolerância e Ouvidoria do SUS.',
    canais,
  });
}

export async function privacidade(req, res) {
  const pagina = await paginas.buscar('privacidade');
  res.render('paginas/privacidade', {
    title: 'Privacidade',
    descricao: 'Como o Mapa SerQueer trata os seus dados, de acordo com a LGPD.',
    titulo: paginas.PAGINAS.privacidade.titulo,
    html: textoParaHtml(pagina.conteudo),
  });
}
