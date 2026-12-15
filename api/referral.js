import admin from 'firebase-admin';

let db = null;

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
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const code = String(req.body?.code || '')
      .slice(0, 64)
      .replace(/[^A-Za-z0-9_-]/g, '');
    if (!code) return res.status(400).json({ error: 'Missing referral code' });

    const landing = String(req.body?.landing || '/').slice(0, 200);
    await getDb().collection('referrals').add({
      code,
      landing,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
