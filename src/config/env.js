import 'dotenv/config';

const isProduction = process.env.NODE_ENV === 'production';

// Em desenvolvimento e testes usamos valores padrão; em produção tudo precisa vir do ambiente.
function required(name, devFallback) {
  const value = process.env[name] || (isProduction ? undefined : devFallback);
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction,
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL', 'postgresql://queermap:queermap@localhost:5432/queermap'),
  sessionSecret: required('SESSION_SECRET', 'dev-secret-nao-use-em-producao'),
  siteUrl: (process.env.SITE_URL || `http://localhost:${process.env.PORT ?? 3000}`).replace(
    /\/$/,
    '',
  ),
  trustProxy: process.env.TRUST_PROXY === 'true' ? 1 : false,

  hashSecret: required('HASH_SECRET', 'dev-hash-nao-use-em-producao'),

  totpKey: required('TOTP_KEY', 'dev-totp-nao-use-em-producao'),

  turnstile: {
    siteKey: required('TURNSTILE_SITE_KEY', '1x00000000000000000000AA'),
    secretKey: required('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA'),
  },

  smtp: {
    host: isProduction ? required('SMTP_HOST') : process.env.SMTP_HOST || null,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || null,
    pass: process.env.SMTP_PASS || null,
  },
  emailRemetente: required('EMAIL_REMETENTE', 'Mapa SerQueer <nao-responda@queermap.test>'),

  // Avisa em todas as páginas que os dados são fictícios.
  demonstracao: process.env.AMBIENTE_DEMONSTRACAO === 'true',

  testeDeCarga: !isProduction && process.env.TESTE_DE_CARGA === 'true',
};
