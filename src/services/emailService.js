import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transporte = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      requireTLS: true,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

export async function enviarEmail({ para, assunto, texto }, { via = transporte } = {}) {
  if (!via && env.isProduction) throw new Error('Falha ao enviar e-mail (SMTP não configurado)');
  if (!via) {
    console.info(`\n[e-mail de desenvolvimento]\nPara: ${para}\nAssunto: ${assunto}\n\n${texto}\n`);
    return;
  }
  try {
    await via.sendMail({ from: env.emailRemetente, to: para, subject: assunto, text: texto });
  } catch (err) {
    console.error('Falha ao enviar e-mail:', err.code ?? err.name ?? 'erro desconhecido');
    throw new Error(`Falha ao enviar e-mail (${err.code ?? 'sem código'})`);
  }
}
