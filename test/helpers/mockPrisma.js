import { mock } from 'node:test';

const originais = [];

// Substitui o método direto (o mock.method() não enxerga o Proxy do Prisma) e guarda o original.
export function mockPrisma(delegate, metodo, implementacao) {
  originais.push([delegate, metodo, delegate[metodo]]);
  const fn = mock.fn(implementacao);
  delegate[metodo] = fn;
  return fn;
}

export function restaurarPrisma() {
  for (const [delegate, metodo, original] of originais.splice(0).reverse()) {
    delegate[metodo] = original;
  }
}
