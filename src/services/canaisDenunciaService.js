import { prisma } from '../db/prisma.js';
import { slugUnico } from '../utils/slug.js';

const ordenacao = [{ ordem: 'asc' }, { nome: 'asc' }];

export function listarAtivos() {
  return prisma.canalDenuncia.findMany({ where: { ativo: true }, orderBy: ordenacao });
}

export function listarTodos() {
  return prisma.canalDenuncia.findMany({ orderBy: ordenacao });
}

export function buscar(id) {
  return prisma.canalDenuncia.findUnique({ where: { id } });
}

export async function atualizar(id, dados) {
  const canal = await prisma.canalDenuncia.update({ where: { id }, data: dados });
  await posicionar(canal);
  return canal;
}

export async function criar(dados) {
  const slug = await slugUnico(dados.nome, async (s) =>
    Boolean(await prisma.canalDenuncia.findUnique({ where: { slug: s } })),
  );
  const canal = await prisma.canalDenuncia.create({ data: { ...dados, slug } });
  await posicionar(canal);
  return canal;
}

// A ordem é a posição dentro da seção: o canal entra nela e os outros são renumerados 1, 2, 3...
async function posicionar({ id, grupo, ordem }) {
  const outros = await prisma.canalDenuncia.findMany({
    where: { grupo, id: { not: id } },
    orderBy: ordenacao,
    select: { id: true },
  });
  const ids = outros.map((c) => c.id);
  ids.splice(Math.max(0, Math.min(ordem - 1, ids.length)), 0, id);
  await prisma.$transaction(
    ids.map((idCanal, i) =>
      prisma.canalDenuncia.update({ where: { id: idCanal }, data: { ordem: i + 1 } }),
    ),
  );
}
