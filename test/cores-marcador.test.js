import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CORES,
  CORES_ONG,
  CORES_ANTIGAS,
  BANDEIRAS_ORGULHO,
} from '../src/controllers/painel/classificacaoController.js';

const css = readFileSync(new URL('../src/public/css/mapa.css', import.meta.url), 'utf8');

test('toda cor ou bandeira oferecida no painel tem estilo no CSS do mapa', () => {
  for (const { valor } of CORES) {
    assert.match(css, new RegExp(`\\.marcador--${valor} \\{`), `falta .marcador--${valor}`);
  }
});

test('as chaves de cor não se repetem e cada lista tem um grupo só', () => {
  const valores = CORES.map((c) => c.valor);
  assert.equal(new Set(valores).size, valores.length);
  for (const [lista, grupo] of [
    [CORES_ONG, 'Cores da ONG Somos'],
    [BANDEIRAS_ORGULHO, 'Bandeiras do orgulho'],
    [CORES_ANTIGAS, 'Cores lisas'],
  ]) {
    assert.ok(
      lista.every((c) => c.grupo === grupo),
      grupo,
    );
  }
  assert.equal(CORES_ONG.length, 13);
  assert.ok(BANDEIRAS_ORGULHO.length >= 15);
});

test('a cor ou a bandeira aparece inteira', () => {
  assert.doesNotMatch(css, /\.marcador__pino::after/);
});

test('as cores da ONG usam os tokens da paleta do manual', () => {
  const base = readFileSync(new URL('../src/public/css/base.css', import.meta.url), 'utf8');
  for (const { valor } of CORES_ONG) {
    const token = valor.replace('somos-', '--somos-');
    assert.match(base, new RegExp(`${token}: #[0-9a-f]{6};`), `falta ${token}`);
  }
});

const slug = (texto) =>
  texto
    .replace(/\s*\(.*\)/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-');

test('a chave de cada opção é o nome que aparece no painel', () => {
  const prefixos = { 'Cores lisas': 'cor-', 'Cores da ONG Somos': 'somos-' };
  for (const { valor, texto, grupo } of CORES) {
    const esperado = `${prefixos[grupo] ?? ''}${slug(texto)}`;
    const chave = valor === 'progresso' ? 'orgulho-progresso' : valor;
    assert.equal(chave, esperado, `"${texto}" está com a chave "${valor}"`);
  }
});

test('a migration converte as chaves antigas gravadas no banco para chaves que existem', () => {
  const sql = readFileSync(
    new URL(
      '../prisma/migrations/20261124130000_renomear_cores_dos_marcadores/migration.sql',
      import.meta.url,
    ),
    'utf8',
  );
  const conversoes = [...sql.matchAll(/WHEN '([^']+)' THEN '([^']+)'/g)].map((m) => [m[1], m[2]]);
  const valores = CORES.map((c) => c.valor);

  // As nove chaves que já podiam estar gravadas no banco precisam estar cobertas.
  for (const antiga of [
    'ambulatorio',
    'ong',
    'saude-sexual',
    'abrigo',
    'albergue',
    'centro-pop',
    'casa-cidadania',
    'acolhimento',
    'padrao',
  ]) {
    assert.ok(
      conversoes.some(([velha]) => velha === antiga),
      `a migration não converte "${antiga}"`,
    );
  }
  for (const [velha, nova] of conversoes) {
    assert.ok(valores.includes(nova), `"${velha}" vira "${nova}", que não existe`);
    assert.ok(!valores.includes(velha), `"${velha}" ainda é uma opção válida`);
  }
});
