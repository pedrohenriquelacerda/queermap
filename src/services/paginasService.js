import { prisma } from '../db/prisma.js';

export const PAGINAS = {
  sobre: { titulo: 'Sobre o Mapa SerQueer', rotulo: 'Sobre' },
  privacidade: { titulo: 'Privacidade', rotulo: 'Privacidade' },
};

const cache = new Map();

export const versao = (pagina) => pagina?.atualizadoEm?.toISOString() ?? '';

export async function buscar(slug) {
  if (!cache.has(slug)) {
    const pagina = await prisma.pagina.findUnique({ where: { slug } });
    cache.set(slug, pagina ?? { slug, conteudo: '', atualizadoEm: null });
  }
  return cache.get(slug);
}

export function esquecerCache() {
  cache.clear();
}

// Quem salva sobre uma versão antiga recebe { conflito } e não apaga a edição de outra pessoa.
export async function salvar(slug, conteudo, versaoEditada) {
  const resultado = await prisma.$transaction(
    async (tx) => {
      const atual = await tx.pagina.findUnique({ where: { slug } });
      if (versao(atual) !== versaoEditada) return { conflito: true, atual };
      const pagina = await tx.pagina.upsert({
        where: { slug },
        create: { slug, conteudo },
        update: { conteudo },
      });
      return { pagina, antes: atual?.conteudo ?? '' };
    },
    { isolationLevel: 'Serializable' },
  );
  cache.delete(slug);
  return resultado;
}
