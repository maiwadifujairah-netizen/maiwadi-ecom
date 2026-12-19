import nodemailer from 'nodemailer';
import { env, mailEnabled } from '../config/env.js';

const transport = mailEnabled
  ? nodemailer.createTransport({
      host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

// An object so tests can stub `send` (same pattern as the payment gateway)
export const mailer = {
  send: async (msg: { to: string; subject: string; html: string }) => {
    await transport!.sendMail({ from: env.smtp.from, ...msg });
  },
};

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
