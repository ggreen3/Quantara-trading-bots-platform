import { getDb, verifyCallbackSecret, entitlementKey } from './mpesa-lib.js';

function metadataMap(callback) {
  const items = callback?.CallbackMetadata?.Item || [];
  const map = {};
  for (const item of items) {
    if (item && item.Name) map[item.Name] = item.Value;
  }
  return map;
}

async function findOrder(db, callback) {
  const checkoutRequestID = String(callback.CheckoutRequestID || '');
  const merchantRequestID = String(callback.MerchantRequestID || '');
  if (checkoutRequestID) {
    const snapshot = await db.collection('mpesaOrders').where('checkoutRequestID', '==', checkoutRequestID).limit(1).get();
    if (!snapshot.empty) return snapshot.docs[0];
  }
  if (merchantRequestID) {
    const snapshot = await db.collection('mpesaOrders').where('merchantRequestID', '==', merchantRequestID).limit(1).get();
    if (!snapshot.empty) return snapshot.docs[0];
  }
  return null;
}

export default async function handler(req, res) {
  if (!verifyCallbackSecret(req)) {
    return res.status(403).json({ error: 'Invalid callback secret' });
  }

  const callback = req.body?.Body?.stkCallback;
  if (!callback) {
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  }

  const accepted = { ResultCode: 0, ResultDesc: 'Accepted' };
  const db = getDb();

  try {
    const order = await findOrder(db, callback);
    if (!order) {
      await db.collection('mpesaCallbacks').add({
        raw: req.body,
        receivedAt: new Date().toISOString(),
        unmatched: true
      });
      return res.status(200).json(accepted);
    }

    const resultCode = Number(callback.ResultCode);
    const data = order.data();
    const meta = metadataMap(callback);
    const now = new Date();

    if (resultCode === 0) {
      const owner = entitlementKey(data.accountId, data.orderRef);
      const entitlementRef = db.collection('entitlements').doc(owner);
      const existing = await entitlementRef.get();
      const existingData = existing.exists ? existing.data() : {};
      const existingLifetime = existingData.plan === 'lifetime' && !existingData.expiresAt;

      await order.ref.update({
        status: 'paid',
        resultCode,
        resultDesc: callback.ResultDesc || 'Payment completed',
        receipt: meta.MpesaReceiptNumber || '',
        paidAmount: Number(meta.Amount || data.amount || 0),
        phone: meta.PhoneNumber || data.phone,
        transactionDate: meta.TransactionDate || '',
        paidAt: now.toISOString(),
        updatedAt: now.toISOString(),
        entitlementKey: owner
      });

      if (!(existingLifetime && data.plan === 'pro')) {
        const expiresAt = data.plan === 'pro'
          ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
          : null;
        await entitlementRef.set({
          plan: data.plan,
          active: true,
          expiresAt,
          orderId: order.id,
          orderRef: data.orderRef,
          updatedAt: now.toISOString()
        });
      }
    } else {
      await order.ref.update({
        status: 'failed',
        resultCode,
        resultDesc: callback.ResultDesc || 'Payment failed',
        updatedAt: now.toISOString()
      });
    }

    return res.status(200).json(accepted);
  } catch (err) {
    await db.collection('mpesaCallbacks').add({
      raw: req.body,
      error: err.message,
      receivedAt: new Date().toISOString()
    });
    return res.status(200).json(accepted);
  }
}
