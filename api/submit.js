// Vercel serverless endpoint: validates and stores a seller enquiry in Supabase.
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const supabaseUrl = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secret) return res.status(503).json({ error: 'Enquiry storage is not configured yet. Please contact HIMALUX AUTO.' });

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : JSON.parse(req.body || '{}');
    const text = (key, max = 2000) => String(body[key] ?? '').trim().slice(0, max);
    if (body.action === 'cleanup') {
      const paths = Array.isArray(body.photo_paths) ? body.photo_paths : [];
      if (paths.length > 8 || paths.some(p => typeof p !== 'string' || !/^enquiries\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(p))) return res.status(400).json({ error: 'The photo list is invalid.' });
      await Promise.all(paths.map(async path => { try { await fetch(supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/car-photos/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'DELETE', headers: { apikey: secret, Authorization: 'Bearer ' + secret } }); } catch (_) {} }));
      return res.status(200).json({ success: true });
    }
    const make = text('make', 100), model = text('model', 100), seller_name = text('name', 150), phone = text('phone', 40);
    if (text('website', 200)) return res.status(400).json({ error: 'The enquiry could not be accepted.' });
    const startedAt = Number(body.form_started_at);
    if (Number.isFinite(startedAt) && startedAt > 0 && Date.now() - startedAt < 2500) return res.status(429).json({ error: 'Please take a moment to review your details before submitting.' });
    const year = Number(body.year);
    const variant = text('variant', 120), fuel = text('fuel', 40), km = text('km', 80), price = Number(body.price);
    if (!make || !model || !variant || !seller_name || !phone || !fuel || body.km === undefined || String(body.km).trim() === '' || !Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'Please complete all required car and contact details.' });
    if (!Number.isSafeInteger(Number(body.km)) || Number(body.km) < 0) return res.status(400).json({ error: 'Please enter valid kilometres driven.' });
    if (!Number.isInteger(year) || year < 1980 || year > new Date().getFullYear()) return res.status(400).json({ error: 'Please select a valid manufacture year.' });
    if (body.consent !== true && body.consent !== 'true' && body.consent !== 'on') return res.status(400).json({ error: 'Please confirm the consent checkbox before submitting.' });
    const photo_paths = Array.isArray(body.photo_paths) ? body.photo_paths : [];
    if (photo_paths.length > 8 || photo_paths.some(p => typeof p !== 'string' || !/^enquiries\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(p))) return res.status(400).json({ error: 'The photo list is invalid. Please select your photos again.' });

    const row = {
      make, model, variant: text('variant', 120), year, fuel: text('fuel', 40), transmission: text('transmission', 60),
      km: text('km', 80), owners: text('owners', 60), condition: text('condition', 60), accident: text('accident', 120), service: text('service', 120),
      photo_paths, district: text('district', 100), area: text('area', 150), inspection: text('inspection', 100),
      insurance: text('insurance', 50), loan: text('loan', 100), regno: text('regno', 40),
      seller_name, phone, email: text('email', 254), price: text('price', 40), timeline: text('timeline', 80),
      calltime: text('calltime', 80), notes: text('notes', 2000), consent: true
    };
    const response = await fetch(supabaseUrl.replace(/\/$/, '') + '/rest/v1/car_enquiries', {
      method: 'POST',
      headers: { apikey: secret, Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(row)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      await Promise.all(photo_paths.map(async path => { try { await fetch(supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/car-photos/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'DELETE', headers: { apikey: secret, Authorization: 'Bearer ' + secret } }); } catch (_) {} }));
      console.error('Supabase enquiry insert failed:', response.status, JSON.stringify(result).slice(0, 500));
      return res.status(502).json({ error: 'We could not save your enquiry right now. Please try again shortly.' });
    }
    const saved = Array.isArray(result) ? result[0] : result;

    // Send an owner notification after the enquiry is safely stored.
    // Email failure must never undo or reject a successfully saved enquiry.
    let notificationSent = false;
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD && process.env.NOTIFICATION_EMAIL) {
      try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            user: process.env.GMAIL_USER,
            pass: process.env.GMAIL_APP_PASSWORD
          }
        });
        const reference = saved && saved.id ? 'HIMA-' + String(saved.id).slice(0, 8).toUpperCase() : 'New enquiry';
        const fields = [
          ['Reference', reference], ['Seller name', row.seller_name], ['Phone / WhatsApp', row.phone],
          ['Email', row.email], ['Car', [row.make, row.model, row.variant].filter(Boolean).join(' ')],
          ['Year', row.year], ['Fuel', row.fuel], ['Transmission', row.transmission],
          ['Mileage', row.km], ['Condition', row.condition], ['District', row.district],
          ['Area', row.area], ['Expected price (NPR)', row.price], ['Selling timeline', row.timeline],
          ['Preferred contact time', row.calltime], ['Accident history', row.accident],
          ['Additional notes', row.notes], ['Photo count', row.photo_paths.length]
        ].filter(([, value]) => value !== undefined && value !== null && value !== '');
        const plain = fields.map(([label, value]) => label + ': ' + value).join('\n');
        const html = '<h2>New HIMALUX AUTO seller enquiry</h2><table cellpadding="7" cellspacing="0" border="1" style="border-collapse:collapse">' +
          fields.map(([label, value]) => '<tr><th align="left">' + String(label).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) +
          '</th><td>' + String(value).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) + '</td></tr>').join('') +
          '</table><p>View and manage this enquiry in your HIMALUX AUTO admin dashboard.</p>';
        await transporter.sendMail({
          from: '"HIMALUX AUTO" <' + process.env.GMAIL_USER + '>',
          to: process.env.NOTIFICATION_EMAIL,
          subject: 'New car selling enquiry: ' + [row.make, row.model].filter(Boolean).join(' ') + ' (' + reference + ')',
          text: plain,
          html
        });
        notificationSent = true;
      } catch (mailError) {
        console.error('Seller enquiry email notification failed:', mailError.message);
      }
    }
    return res.status(201).json({ id: saved && saved.id, reference: saved && saved.id ? 'HIMA-' + String(saved.id).slice(0, 8).toUpperCase() : undefined, notificationSent });
  } catch (error) {
    console.error('Enquiry submission error:', error.message);
    return res.status(400).json({ error: 'The submission could not be processed. Please check the form and try again.' });
  }
};
