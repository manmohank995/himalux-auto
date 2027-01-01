const { BASE, KEY, admin } = require('./_admin');
module.exports = async function handler(req,res) {
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
  const user=await admin(req); if(!user)return res.status(401).json({error:'Please sign in as an authorised owner.'});
  const type=String(req.headers['content-type']||'').toLowerCase();
  const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp' })[type];
  if(!ext)return res.status(415).json({error:'Use a JPG, PNG or WebP photo.'});
  const chunks=[];let size=0;
  for await (const chunk of req) { size+=chunk.length; if(size>5*1024*1024)return res.status(413).json({error:'Each photo must be 5 MB or smaller.'}); chunks.push(chunk); }
  if(!size)return res.status(400).json({error:'Choose a photo first.'});
  const data=Buffer.concat(chunks);
  const valid=type==='image/jpeg' ? data.length>3&&data[0]===0xff&&data[1]===0xd8&&data[2]===0xff : type==='image/png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : data.subarray(0,4).toString()==='RIFF'&&data.subarray(8,12).toString()==='WEBP';
  if(!valid)return res.status(415).json({error:'The file content does not match a supported image format.'});
  const path='listings/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;
  const r=await fetch(BASE()+'/storage/v1/object/car-listings/'+path,{method:'POST',headers:{apikey:KEY(),Authorization:'Bearer '+KEY(),'Content-Type':type,'x-upsert':'false'},body:data});
  if(!r.ok)return res.status(502).json({error:'Photo upload failed. Please try again.'});
  return res.status(200).json({path});
};
module.exports.config = { api: { bodyParser: false } };
