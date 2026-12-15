import { PLANS, getDb, normalizePhone, getMpesaToken, getCallbackUrl, mpesaBase } from './mpesa-lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const plan = String(req.body?.plan || '');
    const selected = PLANS[plan];
    if (!selected) return res.status(400).json({ error: 'Unknown plan' });

    const phone = normalizePhone(req.body?.phone);
    const accountId = String(req.body?.accountId || '').slice(0, 128);
    const shortcode = String(process.env.MPESA_SHORTCODE || '');
    const passkey = process.env.MPESA_PASSKEY;
    if (!shortcode || !passkey) {
      return res.status(500).json({ error: 'M-Pesa shortcode is not configured' });
    }

    const orderRef = `Q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
    const order = await getDb().collection('mpesaOrders').add({
      orderRef,
      plan,
      amount: selected.amount,
      phone,
      accountId,
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    const token = await getMpesaToken();
    const timestamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    const payload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: selected.amount,
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: getCallbackUrl(),
      AccountReference: orderRef,
      TransactionDesc: plan === 'pro' ? 'Quantara Pro monthly' : 'Quantara Lifetime access'
    };

    const response = await fetch(`${mpesaBase()}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!response.ok || String(result.ResponseCode) !== '0') {
      await order.update({
        status: 'failed',
        responseCode: String(result.ResponseCode || ''),
        responseDescription: result.ResponseDescription || 'STK push failed',
        updatedAt: new Date().toISOString()
      });
      return res.status(502).json({
        error: result.ResponseDescription || 'STK push failed',
        orderId: order.id
      });
    }

    await order.update({
      status: 'initiated',
      merchantRequestID: result.MerchantRequestID || '',
      checkoutRequestID: result.CheckoutRequestID || '',
      updatedAt: new Date().toISOString()
    });

    return res.status(200).json({
      ok: true,
      orderId: order.id,
      orderRef,
      message: result.CustomerMessage || 'Check your phone to complete payment.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
