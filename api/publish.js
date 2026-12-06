const crypto = require('crypto');
const { getJson, putJson } = require('./_store');

function normCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

function genId() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(7);
  let id = '';
  for (let i = 0; i < 7; i++) id += chars[bytes[i] % chars.length];
  return id;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const code = normCode(body.code);
  if (!code) return res.status(400).json({ ok: false, error: '请输入兑换码（卡密）' });

  try {
    const rec = await getJson(`codes/${code}.json`);
    if (!rec) return res.status(404).json({ ok: false, error: '兑换码不存在，请检查是否输入有误' });

    if (body.verifyOnly) {
      return res.status(200).json({ ok: true, status: rec.status, cardId: rec.cardId || '' });
    }

    if (rec.status === 'used') {
      return res.status(409).json({ ok: false, error: '该兑换码已使用过', cardId: rec.cardId || '' });
    }

    const data = body.data || {};
    const serialized = JSON.stringify(data);
    if (serialized.length > 1200000) {
      return res.status(413).json({ ok: false, error: '照片或内容过大，请换一张较小的图片' });
    }

    const id = genId();
    const cardPayload = {
      id,
      createdAt: new Date().toISOString(),
      style: data.style === 'anime' ? 'anime' : 'cyber',
      theme: ['cyber', 'otome', 'idol', 'pet'].includes(data.theme) ? data.theme : 'cyber',
      product: ['cyber', 'otome', 'idol', 'pet'].includes(data.product) ? data.product : 'cyber',
      to: String(data.to || '').slice(0, 20),
      from: String(data.from || '').slice(0, 30),
      age: String(data.age || '').slice(0, 4),
      date: String(data.date || '').slice(0, 20),
      opening: String(data.opening || '').slice(0, 200),
      msg: String(data.msg || '').slice(0, 1200),
      dear: String(data.dear || '').slice(0, 40),
      letter: String(data.letter || '').slice(0, 8000),
      egg: String(data.egg || '').slice(0, 500),
      photo: typeof data.photo === 'string' && data.photo.startsWith('data:image/') ? data.photo : '',
      photoMode: data.photoMode === 'soft' ? 'soft' : 'holo',
      photoAlpha: Number(data.photoAlpha) || 0.62
    };
    if (data.style === 'anime') {
      cardPayload.theme = String(data.theme || '').slice(0, 24);
      cardPayload.rarity = ['UR', 'SSR', 'SP', 'EX'].includes(data.rarity) ? data.rarity : 'UR';
      cardPayload.title = String(data.title || '').slice(0, 30);
      cardPayload.photoFilter = ['vivid', 'mineral', 'crimson', 'jade'].includes(data.photoFilter) ? data.photoFilter : 'mineral';
      cardPayload.photoScale = Math.min(2.4, Math.max(1, Number(data.photoScale) || 1));
      cardPayload.photoX = Math.min(100, Math.max(0, Number(data.photoX ?? 50)));
      cardPayload.photoY = Math.min(100, Math.max(0, Number(data.photoY ?? 35)));
      cardPayload.stats = String(data.stats || '').slice(0, 200);
      cardPayload.wishes = String(data.wishes || '').slice(0, 120);
    }

    await putJson(`cards/${id}.json`, cardPayload);
    rec.status = 'used';
    rec.cardId = id;
    rec.usedAt = new Date().toISOString();
    rec.toName = cardPayload.to;
    await putJson(`codes/${code}.json`, rec);

    return res.status(200).json({ ok: true, id });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || '发布失败，请稍后重试' });
  }
};
