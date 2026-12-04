import { readFileSync } from 'node:fs';
import { prisma } from '../../src/db/prisma.js';
import { esquecerCache } from '../../src/services/paginasService.js';
import { mockPrisma } from './mockPrisma.js';

// O texto inicial das páginas vem da migration, então os testes conferem o que vai para o ar.
const sql = readFileSync(
  new URL(
    '../../prisma/migrations/20261203233556_revisao_painel_mapa_e_paginas/migration.sql',
    import.meta.url,
  ),
  'utf8',
);
export const TEXTOS_INICIAIS = Object.fromEntries(
  [...sql.matchAll(/\('(\w+)', \$\$([\s\S]*?)\$\$/g)].map(([, slug, texto]) => [slug, texto]),
);

export function simularPaginas(textos = TEXTOS_INICIAIS) {
  esquecerCache();
  const linhas = Object.fromEntries(
    Object.entries(textos).map(([slug, conteudo]) => [
      slug,
      { slug, conteudo, atualizadoEm: new Date('2026-12-01T12:00:00Z') },
    ]),
  );
  mockPrisma(prisma.pagina, 'findUnique', async ({ where }) => linhas[where.slug] ?? null);
  return linhas;
}
