const crypto = require('crypto');
const { putJson, listJson, useBlob } = require('./_store');

function randSeg(n) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const bytes = crypto.randomBytes(n);
  for (let i = 0; i < n; i++) s += chars[bytes[i] % chars.length];
  return s;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const adminKey = process.env.ADMIN_KEY || 'admin123';
  const provided = req.headers['x-admin-key'] || (req.body && req.body.adminKey) || '';
  if (provided !== adminKey) {
    return res.status(401).json({ ok: false, error: '管理员密码错误' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const action = body.action || 'list';

  try {
    if (action === 'generate') {
      const count = Math.min(50, Math.max(1, parseInt(body.count, 10) || 10));
      const note = String(body.note || '').slice(0, 40);
      const created = [];
      const now = new Date().toISOString();
      for (let i = 0; i < count; i++) {
        const code = `NC-${randSeg(4)}-${randSeg(4)}`;
        const rec = { code, status: 'unused', note, createdAt: now, cardId: '', usedAt: '' };
        await putJson(`codes/${code}.json`, rec);
        created.push(rec);
      }
      return res.status(200).json({ ok: true, codes: created, mode: useBlob() ? 'vercel-blob' : 'local' });
    }

    if (action === 'list') {
      const items = await listJson('codes/', 200);
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return res.status(200).json({ ok: true, codes: items, mode: useBlob() ? 'vercel-blob' : 'local' });
    }

    return res.status(400).json({ ok: false, error: '未知操作' });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || '服务器错误' });
  }
};
