import { mkdir, writeFile } from 'node:fs/promises';
import nodemailer from 'nodemailer';
import { env } from './env';

export async function sendEmail(to: string, subject: string, text: string) {
  if (env.emailMode === 'file') {
    await mkdir('.dev-mail', { recursive: true });
    await writeFile(`.dev-mail/${Date.now()}-${crypto.randomUUID()}.json`, JSON.stringify({ to, subject, text }));
    return;
  }
  if (env.emailMode === 'smtp' && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 465);
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await transport.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject, text });
    return;
  }
  if (env.emailMode === 'resend' && process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
    });
    if (!res.ok) throw new Error(`Email provider returned ${res.status}`);
    return;
  }
  throw new Error('Email is not configured. Set EMAIL_MODE to "smtp", "resend" or "file".');
}
