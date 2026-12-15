import { getDb, entitlementKey } from './mpesa-lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const db = getDb();
    let key = String(req.query.accountId || '');

    if (!key && req.query.orderId) {
      const order = await db.collection('mpesaOrders').doc(String(req.query.orderId)).get();
      if (!order.exists) return res.status(404).json({ error: 'Order not found' });
      const data = order.data();
      key = entitlementKey(data.accountId, data.orderRef);
    }

    if (!key) return res.status(400).json({ error: 'Missing accountId or orderId' });
    key = entitlementKey(key);

    const doc = await db.collection('entitlements').doc(key).get();
    if (!doc.exists) return res.status(200).json({ active: false, plan: null });

    const data = doc.data();
    const expiresAt = data.expiresAt || null;
    const active = Boolean(data.active) && (!expiresAt || new Date(expiresAt).getTime() > Date.now());

    return res.status(200).json({
      active,
      plan: data.plan || null,
      expiresAt,
      orderRef: data.orderRef || null,
      updatedAt: data.updatedAt || null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
