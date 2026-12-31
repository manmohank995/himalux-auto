// Vercel serverless endpoint: accepts one image per request so uploads stay below the request-size limit.
const { randomUUID } = require('crypto');
const uploadAttempts = new Map();

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const supabaseUrl = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secret) return res.status(503).json({ error: 'Photo uploads are not configured yet. Please contact HIMALUX AUTO.' });

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now(), recent = (uploadAttempts.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  if (recent.length >= 12) return res.status(429).json({ error: 'Too many photo uploads. Please wait a little and try again.' });\n  recent.push(now); uploadAttempts.set(ip, recent);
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
    const data = Buffer.concat(chunks);
    const validImage = mime === 'image/jpeg' ? data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff : mime === 'image/png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : data.subarray(0,4).toString() === 'RIFF' && data.subarray(8,12).toString() === 'WEBP';
    if (!validImage) return res.status(415).json({ error: 'The file content does not match a supported image format.' });

    const path = 'enquiries/' + randomUUID() + '.' + extensions[mime];
    const response = await fetch(supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/car-photos/' + path, {
      method: 'POST',
      headers: { apikey: secret, Authorization: 'Bearer ' + secret, 'Content-Type': mime, 'x-upsert': 'false' },
      body: data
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
