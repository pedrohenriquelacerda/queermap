// Smoke test: confere se as páginas principais de um site já no ar respondem com o conteúdo esperado.
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:3000' },
    timeout: { type: 'string', default: '60' },
  },
});
const base = values.url.replace(/\/$/, '');
const limite = Number(values.timeout) * 1000;

const tem = (trecho) => (r) => r.texto.includes(trecho) || `falta o texto "${trecho}"`;
const tipo = (esperado) => (r) =>
  (r.headers.get('content-type') ?? '').includes(esperado) ||
  `tipo "${r.headers.get('content-type')}"`;

const verificacoes = [
  {
    nome: 'Servidor e banco',
    caminho: '/health',
    status: 200,
    conferir: [(r) => r.texto.includes('"db":"ok"') || `resposta ${r.texto}`],
  },
  {
    nome: 'Mapa',
    caminho: '/',
    status: 200,
    conferir: [tem('Espaços de cuidado no Rio Grande do Sul')],
  },
  {
    nome: 'Sobre',
    caminho: '/sobre',
    status: 200,
    conferir: [tem('<h1>Sobre o Mapa SerQueer</h1>')],
  },
  {
    nome: 'Canais de denúncia',
    caminho: '/canais-de-denuncia',
    status: 200,
    conferir: [tem('<h1>Canais de denúncia</h1>'), tem('href="tel:')],
  },
  {
    nome: 'Privacidade',
    caminho: '/privacidade',
    status: 200,
    conferir: [tem('<h1>Privacidade</h1>')],
  },
  {
    nome: 'Formulário de envio',
    caminho: '/enviar',
    status: 200,
    conferir: [tem('<h1>Enviar sugestão ou relato</h1>'), tem('cf-turnstile')],
  },
  {
    nome: 'Login do painel',
    caminho: '/painel/entrar',
    status: 200,
    conferir: [tem('Entrar no painel')],
  },
  {
    nome: 'Painel exige login',
    caminho: '/painel',
    status: 302,
    conferir: [
      (r) => (r.headers.get('location') ?? '').startsWith('/painel/entrar') || 'não redirecionou',
    ],
  },
  { nome: 'CSS do site', caminho: '/css/base.css', status: 200, conferir: [tipo('text/css')] },
  {
    nome: 'Cores dos marcadores',
    caminho: '/css/cores-personalizadas.css',
    status: 200,
    conferir: [tipo('text/css')],
  },
  {
    nome: 'Biblioteca do mapa',
    caminho: '/vendor/leaflet/leaflet.js',
    status: 200,
    conferir: [tipo('javascript')],
  },
  {
    nome: 'Página inexistente',
    caminho: '/pagina-que-nao-existe',
    status: 404,
    conferir: [tem('Página não encontrada')],
  },
  {
    nome: 'Cabeçalhos de segurança',
    caminho: '/',
    status: 200,
    conferir: [
      (r) => r.headers.has('content-security-policy') || 'sem Content-Security-Policy',
      (r) => r.headers.has('x-content-type-options') || 'sem X-Content-Type-Options',
    ],
  },
];

async function verificar({ caminho, status, conferir }) {
  const inicio = performance.now();
  const resposta = await fetch(base + caminho, {
    redirect: 'manual',
    signal: AbortSignal.timeout(limite),
  });
  const r = { headers: resposta.headers, texto: await resposta.text() };
  const ms = Math.round(performance.now() - inicio);
  if (resposta.status !== status)
    return { ms, erro: `status ${resposta.status}, esperado ${status}` };
  for (const regra of conferir) {
    const resultado = regra(r);
    if (resultado !== true) return { ms, erro: resultado };
  }
  return { ms };
}

function motivo(erro) {
  if (erro.name === 'TimeoutError') return 'sem resposta (tempo esgotado)';
  const codigo = erro.cause?.code;
  if (codigo === 'ECONNREFUSED') return 'conexão recusada';
  if (codigo === 'ENOTFOUND') return 'endereço não encontrado';
  return erro.cause?.message ?? erro.message;
}

console.log(`Smoke test em ${base}\n`);

// Sem servidor no ar, as 13 verificações falhariam pelo mesmo motivo: avisa uma vez e para.
try {
  await fetch(base, { redirect: 'manual', signal: AbortSignal.timeout(limite) });
} catch (erro) {
  console.error(`Não foi possível acessar ${base}: ${motivo(erro)}.`);
  console.error(
    'Confira se o servidor está rodando (npm run dev) ou se o endereço em --url está certo.',
  );
  process.exit(1);
}

let falhas = 0;
for (const v of verificacoes) {
  let resultado;
  try {
    resultado = await verificar(v);
  } catch (erro) {
    resultado = { ms: 0, erro: motivo(erro) };
  }
  if (resultado.erro) falhas++;
  const marca = resultado.erro ? 'FALHOU' : 'ok    ';
  const detalhe = resultado.erro ? `  → ${resultado.erro}` : '';
  console.log(
    `${marca} ${v.nome.padEnd(26)} ${v.caminho.padEnd(32)} ${String(resultado.ms).padStart(6)} ms${detalhe}`,
  );
}

console.log(
  falhas
    ? `\n${falhas} de ${verificacoes.length} verificações falharam.`
    : `\nTodas as ${verificacoes.length} verificações passaram.`,
);
process.exitCode = falhas ? 1 : 0;
