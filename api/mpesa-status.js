import { getDb } from './mpesa-lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const id = String(req.query.id || '');
  if (!id) return res.status(400).json({ error: 'Missing order id' });

  try {
    const doc = await getDb().collection('mpesaOrders').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Order not found' });
    const data = doc.data();

    return res.status(200).json({
      status: data.status || 'pending',
      plan: data.plan || null,
      amount: data.amount || 0,
      orderRef: data.orderRef || null,
      message: data.resultDesc || data.responseDescription || (data.status === 'paid' ? 'Payment received' : 'Waiting for payment confirmation'),
      receipt: data.receipt || null,
      paidAt: data.paidAt || null,
      entitlementKey: data.entitlementKey || null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
