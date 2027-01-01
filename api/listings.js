const { BASE, KEY, admin } = require('./_admin');
const TABLE = BASE() + '/rest/v1/car_listings';
async function signed(path) {
  const r = await fetch(BASE() + '/storage/v1/object/sign/car-listings/' + path.split('/').map(encodeURIComponent).join('/') , {
    method: 'POST', headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 604800 })
  });
  if (!r.ok) return null;
  const d = await r.json(); return d.signedURL ? (d.signedURL.startsWith('http') ? d.signedURL : BASE() + '/storage/v1' + d.signedURL) : null;
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const isAdmin = await admin(req);
    const url = TABLE + '?select=*&order=created_at.desc' + (isAdmin ? '' : '&status=in.(published,sold)');
    const r = await fetch(url, { headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY() } });
    if (!r.ok) return res.status(502).json({ error: 'Could not load car listings.' });
    const rows = await r.json();
    for (const row of rows) row.photos = await Promise.all((row.photo_paths || []).map(signed));
    return res.status(200).json({ listings: rows });
  }
  const user = await admin(req);
  if (!user) return res.status(401).json({ error: 'Please sign in as an authorised owner.' });
  const headers = { apikey: KEY(), Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json', Prefer: 'return=representation' };
  try {
    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.make || !b.model || !Number.isInteger(Number(b.year))) return res.status(400).json({ error: 'Make, model and year are required.' });
      if (!Array.isArray(b.photo_paths) || b.photo_paths.length > 15 || b.photo_paths.some(p => typeof p !== 'string' || !/^listings\/[A-Za-z0-9._-]+\.(jpg|png|webp)$/i.test(p))) return res.status(400).json({ error: 'The listing photo list is invalid.' });
      const r = await fetch(TABLE, { method: 'POST', headers, body: JSON.stringify({ make:b.make, model:b.model, year:Number(b.year), fuel:b.fuel||'', transmission:b.transmission||'', km:b.km||'', price_npr:b.price_npr===''||b.price_npr==null?null:Number(b.price_npr), description:b.description||'', photo_paths:Array.isArray(b.photo_paths)?b.photo_paths:[], status:b.status==='draft'?'draft':'published' }) });
      const d = await r.json(); if (!r.ok) return res.status(400).json({ error: d.message || d.details || 'Could not save listing.' });
      return res.status(201).json({ listing:d[0] });
    }
    const id = String(req.query.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'A valid listing ID is required.' });
    if (req.method === 'PATCH') {
      const b = req.body || {}, allowed = ['make','model','year','fuel','transmission','km','price_npr','description','photo_paths','status'], clean = {};
      for (const k of allowed) if (b[k] !== undefined) clean[k] = b[k];
      if (clean.photo_paths !== undefined && (!Array.isArray(clean.photo_paths) || clean.photo_paths.length > 15 || clean.photo_paths.some(p => typeof p !== 'string' || !/^listings\/[A-Za-z0-9._-]+\.(jpg|png|webp)$/i.test(p)))) return res.status(400).json({ error: 'The listing photo list is invalid.' });
      if (clean.status !== undefined && !['draft','published','sold'].includes(clean.status)) return res.status(400).json({ error: 'Choose draft, published or sold status.' });
      const beforeRes = await fetch(TABLE + '?id=eq.' + id + '&select=photo_paths', { headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY() } });
      if (!beforeRes.ok) return res.status(400).json({ error: 'Could not load the current listing photos.' });
      const before = (await beforeRes.json())[0];
      const r = await fetch(TABLE + '?id=eq.' + id, { method:'PATCH', headers, body:JSON.stringify(clean) });
      const d=await r.json(); if(!r.ok)return res.status(400).json({error:d.message||'Could not update listing.'});
      if (Array.isArray(clean.photo_paths)) {
        const kept = new Set(clean.photo_paths);
        const removed = (Array.isArray(before?.photo_paths) ? before.photo_paths : []).filter(p => !kept.has(p) && /^listings\/[A-Za-z0-9._-]+\.(jpg|png|webp)$/i.test(p));
        if (removed.length) {
          const cleanup = await fetch(BASE() + '/storage/v1/object/car-listings', {
            method: 'DELETE',
            headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ prefixes: removed })
          });
          if (!cleanup.ok) console.error('Listing updated but removed-photo cleanup failed:', await cleanup.text());
        }
      }
      return res.status(200).json({listing:d[0]});
    }
    if (req.method === 'DELETE') {
      const lookup = await fetch(TABLE + '?id=eq.' + id + '&select=photo_paths', { headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY() } });
      if (!lookup.ok) return res.status(400).json({ error: 'Could not find listing photos.' });
      const existing = (await lookup.json())[0];
      const r = await fetch(TABLE + '?id=eq.' + id, { method: 'DELETE', headers });
      if (!r.ok) return res.status(400).json({ error: 'Could not delete listing.' });
      const paths = Array.isArray(existing?.photo_paths) ? existing.photo_paths : [];
      if (paths.length) {
        const cleanup = await fetch(BASE() + '/storage/v1/object/car-listings', {
          method: 'DELETE',
          headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefixes: paths })
        });
        if (!cleanup.ok) console.error('Listing deleted but photo cleanup failed:', await cleanup.text());
      }
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({error:'Method not allowed.'});
  } catch (e) { return res.status(500).json({ error:'Listing service error.' }); }
};