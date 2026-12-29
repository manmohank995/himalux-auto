// Vercel serverless endpoint: validates and stores a seller enquiry in Supabase.
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const supabaseUrl = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secret) return res.status(503).json({ error: 'Enquiry storage is not configured yet. Please contact HIMALUX AUTO.' });

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : JSON.parse(req.body || '{}');
    const text = (key, max = 2000) => String(body[key] ?? '').trim().slice(0, max);
    const make = text('make', 100), model = text('model', 100), seller_name = text('name', 150), phone = text('phone', 40);
    const year = Number(body.year);
    if (!make || !model || !seller_name || !phone) return res.status(400).json({ error: 'Please complete the required car and contact details.' });
    if (!Number.isInteger(year) || year < 1980 || year > new Date().getFullYear()) return res.status(400).json({ error: 'Please select a valid manufacture year.' });
    if (body.consent !== true && body.consent !== 'true' && body.consent !== 'on') return res.status(400).json({ error: 'Please confirm the consent checkbox before submitting.' });
    const photo_paths = Array.isArray(body.photo_paths) ? body.photo_paths : [];
    if (photo_paths.length > 12 || photo_paths.some(p => typeof p !== 'string' || !/^enquiries\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(p))) return res.status(400).json({ error: 'The photo list is invalid. Please select your photos again.' });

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
      console.error('Supabase enquiry insert failed:', response.status, JSON.stringify(result).slice(0, 500));
      return res.status(502).json({ error: 'We could not save your enquiry right now. Please try again shortly.' });
    }
    const saved = Array.isArray(result) ? result[0] : result;
    return res.status(201).json({ id: saved && saved.id, reference: saved && saved.id ? 'HIMA-' + String(saved.id).slice(0, 8).toUpperCase() : undefined });
  } catch (error) {
    console.error('Enquiry submission error:', error.message);
    return res.status(400).json({ error: 'The submission could not be processed. Please check the form and try again.' });
  }
};
