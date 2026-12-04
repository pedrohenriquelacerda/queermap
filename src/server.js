import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { agendarLimpeza } from './services/limpezaService.js';
import { agendarResumoDiario } from './services/rotinasService.js';

const PgStore = connectPgSimple(session);
// A tabela "session" é criada pelas migrations do Prisma (model Session).
const sessionStore = new PgStore({ conString: env.databaseUrl, tableName: 'session' });

const app = createApp({ sessionStore });

const server = app.listen(env.port, () => {
  console.log(`Servidor rodando em http://localhost:${env.port}`);
});

// Rotinas diárias (ao iniciar e a cada 6 h): limpeza de dados vencidos e resumo de envios para a ONG.
const pararLimpeza = agendarLimpeza();
const pararResumo = agendarResumoDiario();

let encerrando = false;

async function shutdown(signal) {
  if (encerrando) process.exit(1);
  encerrando = true;
  console.log(`${signal} recebido, encerrando...`);
  pararLimpeza();
  pararResumo();
  server.close(async () => {
    sessionStore.close();
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
