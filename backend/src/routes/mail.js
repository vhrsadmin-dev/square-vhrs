import { Router } from 'express';
import { pool } from '../db.js';
import { sendMail, smtpConfigured } from '../mailer.js';

export const mailRouter = Router();
mailRouter.get('/mail/status', (req, res) => res.json({ smtp: smtpConfigured(), from: process.env.SMTP_FROM || process.env.SMTP_USER || null }));
/* app-initiated notices (vendor assignment, reminders …) */
mailRouter.post('/mail/send', async (req, res) => {
  const { to, cc, subject, text, context } = req.body || {};
  if (!subject || !text) return res.status(400).json({ error: 'Subject and message are required.' });
  res.json(await sendMail({ to, cc, subject, text, context, by: req.user.id }));
});
mailRouter.get('/mail/log', async (req, res) => {
  const [rows] = await pool.query(`SELECT id, to_addr \`to\`, cc_addr cc, subject, context, status, error, created_at at FROM mail_log ${req.query.context ? 'WHERE context LIKE ?' : ''} ORDER BY id DESC LIMIT 200`, req.query.context ? [`${req.query.context}%`] : []);
  res.json({ rows });
});
