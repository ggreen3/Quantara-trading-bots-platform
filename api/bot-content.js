import admin from 'firebase-admin';

let db = null;
let initError = null;

function getDb() {
  if (db) return db;
  if (!process.env.FIREBASE_ADMIN_SDK) {
    throw new Error('FIREBASE_ADMIN_SDK is not configured');
  }
  if (!admin.apps.length) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_ADMIN_SDK);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  db = admin.firestore();
  return db;
}

export default async function handler(req, res) {
  const { id } = req.query;
  const accessToken = req.headers.authorization?.replace('Bearer ', '');
  if (!accessToken) return res.status(401).json({ error: 'Missing token' });

  try {
    const doc = await getDb().collection('bots').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Bot not found' });

    const data = doc.data();
    let html;
    if (data.engine === 'math' || data.engine === 'super') {
      html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#07090d"><title>' + String(data.name || id).replace(/</g, '&lt;') + ' — Quantara</title>' +
        '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
        '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">' +
        '<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/bot-styles.css"></head><body>' +
        '<script>window.__QUANTARA_BOT_ID__=' + JSON.stringify(data.engine === 'super' ? 'super' : id) + ';</script>' +
        '<script src="/math-engine.js"></script><script src="/math-ui.js"></script></body></html>';
    } else {
      html = data.htmlContent || '';
    }
    const config = {
      token: accessToken,
      accountId: req.headers['x-deriv-account-id'] || '',
      appId: process.env.DERIV_APP_ID || '32FdjBnT7wM8d88xwBoOQ',
      balance: req.headers['x-deriv-balance'] || '0'
    };
    const bridgeScript = `<script>window.__QUANTARA__=${JSON.stringify(config)};</script><script src="/bridge.js"></script>`;
    html = html.replace('</head>', bridgeScript + '</head>');

    const allowed = ['localhost', '127.0.0.1', process.env.VERCEL_URL, 'quantara-trading-bots-platform.vercel.app', process.env.ALLOWED_DOMAIN].filter(Boolean);
    if (allowed.length) {
      const domainLock = `<script>if(!${JSON.stringify(allowed)}.includes(location.hostname)){document.body.innerHTML='<h1>Unauthorized</h1>';throw new Error('Domain not allowed');}</script>`;
      html = html.replace('</head>', domainLock + '</head>');
    }

    res.setHeader('Content-Type', 'text/html');
    return res.status(200).send(html);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
