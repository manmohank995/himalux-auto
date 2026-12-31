const BASE = () => (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = () => process.env.SUPABASE_ANON_KEY || '';
async function admin(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token || !BASE() || !KEY() || !ANON()) return null;
  try {
    const userRes = await fetch(BASE() + '/auth/v1/user', {
      headers: { apikey: ANON(), Authorization: 'Bearer ' + token }
    });
    if (!userRes.ok) return null;
    const user = await userRes.json();
    const check = await fetch(BASE() + '/rest/v1/admin_users?user_id=eq.' + encodeURIComponent(user.id) + '&select=user_id&limit=1', {
      headers: { apikey: ANON(), Authorization: 'Bearer ' + token }
    });
    if (!check.ok || !(await check.json()).length) return null;
    return user;
  } catch (_) {
    return null;
  }
}
module.exports = { BASE, KEY, admin };
