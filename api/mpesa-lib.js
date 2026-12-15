import admin from 'firebase-admin';

let db = null;

export const PLANS = {
  pro: {
    amount: 2500,
    label: 'Quantara Pro Monthly',
    description: 'Monthly access to all Quantara premium strategies',
    days: 30
  },
  lifetime: {
    amount: 12000,
    label: 'Quantara Lifetime',
    description: 'Lifetime access to all Quantara premium strategies',
    days: null
  }
};

export function getDb() {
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

export function normalizePhone(value) {
  let phone = String(value || '').replace(/[^\d+]/g, '');
  if (phone.startsWith('+')) phone = phone.slice(1);
  if (phone.startsWith('0')) phone = '254' + phone.slice(1);
  else if (phone.startsWith('7')) phone = '254' + phone;
  if (!/^2547\d{8}$/.test(phone)) {
    throw new Error('Enter a valid Kenyan M-Pesa number, e.g. 0712345678');
  }
  return phone;
}

export function mpesaBase() {
  return process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

export async function getMpesaToken() {
  const key = process.env.MPESA_CONSUMER_KEY;
  const secret = process.env.MPESA_CONSUMER_SECRET;
  if (!key || !secret) throw new Error('M-Pesa credentials are not configured');

  const auth = Buffer.from(`${key}:${secret}`).toString('base64');
  const response = await fetch(`${mpesaBase()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  if (!response.ok) throw new Error(`M-Pesa auth failed (${response.status})`);
  const data = await response.json();
  if (!data.access_token) throw new Error('M-Pesa auth returned no token');
  return data.access_token;
}

export function getCallbackUrl() {
  let url = process.env.MPESA_CALLBACK_URL;
  if (!url) {
    const host = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'https://quantara-trading-bots-platform.vercel.app';
    url = `${host}/api/mpesa-callback`;
  }
  const secret = process.env.MPESA_CALLBACK_SECRET;
  if (secret && !url.includes('secret=')) {
    url += `${url.includes('?') ? '&' : '?'}secret=${encodeURIComponent(secret)}`;
  }
  return url;
}

export function verifyCallbackSecret(req) {
  const secret = process.env.MPESA_CALLBACK_SECRET;
  if (!secret) return true;
  return String(req.query?.secret || '') === secret;
}

export function entitlementKey(accountId, orderRef) {
  return String(accountId || orderRef || 'anonymous').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128);
}
