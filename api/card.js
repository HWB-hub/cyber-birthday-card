const { getJson } = require('./_store');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const id = String((req.query && req.query.id) || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id) return res.status(400).json({ ok: false, error: '缺少贺卡 ID' });

  try {
    const card = await getJson(`cards/${id}.json`);
    if (!card) return res.status(404).json({ ok: false, error: '未找到该贺卡或链接已失效' });
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({ ok: true, card });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || '读取失败' });
  }
};
