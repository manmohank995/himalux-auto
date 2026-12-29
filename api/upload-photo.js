// Vercel serverless endpoint: accepts one image per request so uploads stay below the request-size limit.
const { randomUUID } = require('crypto');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const supabaseUrl = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secret) return res.status(503).json({ error: 'Photo uploads are not configured yet. Please contact HIMALUX AUTO.' });

  const mime = String(req.headers['content-type'] || '').split(';')[0].toLowerCase();
  const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  if (!extensions[mime]) return res.status(415).json({ error: 'Only JPG, PNG and WebP photos are accepted.' });

  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) return res.status(413).json({ error: 'Each photo must be 5 MB or smaller.' });
      chunks.push(chunk);
    }
    if (!size) return res.status(400).json({ error: 'The uploaded photo is empty.' });

    const path = 'enquiries/' + randomUUID() + '.' + extensions[mime];
    const response = await fetch(supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/car-photos/' + path, {
      method: 'POST',
      headers: { apikey: secret, Authorization: 'Bearer ' + secret, 'Content-Type': mime, 'x-upsert': 'false' },
      body: Buffer.concat(chunks)
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error('Supabase photo upload failed:', response.status, detail.slice(0, 300));
      return res.status(502).json({ error: 'A photo could not be stored. Please try again.' });
    }
    return res.status(200).json({ path });
  } catch (error) {
    console.error('Photo upload error:', error.message);
    return res.status(500).json({ error: 'Photo upload failed. Please try again.' });
  }
};

module.exports.config = { api: { bodyParser: false } };
