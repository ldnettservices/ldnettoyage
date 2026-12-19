// Reçoit le formulaire de devis et l'envoie par e-mail à contact@ldnetservices.fr
// Variables à définir dans Vercel (Settings > Environment Variables) :
//   SMTP_HOST, SMTP_PORT (465 ou 587), SMTP_USER, SMTP_PASS
//   MAIL_TO (facultatif, par défaut contact@ldnetservices.fr)
//   N8N_WEBHOOK (facultatif : copie de la demande vers n8n)
const nodemailer = require('nodemailer');

const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => String(v || '').trim().slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (b.website) return res.status(200).json({ ok: true }); // robot

  const d = {
    prenom: clean(b.prenom, 80), nom: clean(b.nom, 80), email: clean(b.email, 160),
    telephone: clean(b.telephone, 40), service: clean(b.service, 60),
    message: clean(b.message, 5000), page: clean(b.page, 200),
  };
  if (!d.prenom || !d.nom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || !d.message || b.consentement_rgpd !== true) {
    return res.status(400).json({ ok: false, error: 'Champs invalides' });
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  const rows = [['Nom', `${d.prenom} ${d.nom}`], ['E-mail', d.email], ['Téléphone', d.telephone || '—'],
    ['Prestation', d.service || '—'], ['Page', d.page || '—']];
  const html = `<h2>Nouvelle demande de devis — ldnetservices.fr</h2>
<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif">
${rows.map(([k, v]) => `<tr><td style="font-weight:bold">${k}</td><td>${esc(v)}</td></tr>`).join('')}
</table><h3>Besoin</h3><p style="white-space:pre-wrap;font-family:Arial,sans-serif">${esc(d.message)}</p>`;
  const text = rows.map(([k, v]) => `${k} : ${v}`).join('\n') + `\n\nBesoin :\n${d.message}`;

  try {
    await transporter.sendMail({
      from: `"Site LDNET" <${process.env.SMTP_USER}>`,
      to: process.env.MAIL_TO || 'contact@ldnetservices.fr',
      replyTo: `"${d.prenom} ${d.nom}" <${d.email}>`,
      subject: `Demande de devis — ${d.prenom} ${d.nom}${d.service ? ' — ' + d.service : ''}`,
      text, html,
    });
  } catch (err) {
    console.error('Envoi e-mail impossible', err.message);
    return res.status(502).json({ ok: false });
  }

  if (process.env.N8N_WEBHOOK) {
    try {
      await fetch(process.env.N8N_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...d, nom_complet: `${d.prenom} ${d.nom}`, consentement_rgpd: true, date: new Date().toISOString() }) });
    } catch (e) { console.error('n8n indisponible', e.message); }
  }
  return res.status(200).json({ ok: true });
};
