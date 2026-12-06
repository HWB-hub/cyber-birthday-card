const fs = require('fs');
const path = require('path');

const LOCAL_DIR = path.join(__dirname, '..', '.local_data');
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

let blobMod = null;
function getBlob() {
  if (!blobMod) blobMod = require('@vercel/blob');
  return blobMod;
}

function localPath(key) {
  const safe = key.replace(/[^a-zA-Z0-9._/-]/g, '');
  const full = path.join(LOCAL_DIR, safe);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  return full;
}

async function putJson(key, obj) {
  const body = JSON.stringify(obj);
  if (useBlob()) {
    const { put } = getBlob();
    await put(key, body, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json; charset=utf-8'
    });
    return;
  }
  fs.writeFileSync(localPath(key), body, 'utf8');
}

async function getJson(key) {
  if (useBlob()) {
    const { list } = getBlob();
    const { blobs } = await list({ prefix: key, limit: 5 });
    const hit = blobs.find(b => b.pathname === key);
    if (!hit) return null;
    const res = await fetch(hit.url + '?t=' + Date.now());
    if (!res.ok) return null;
    return await res.json();
  }
  const p = localPath(key);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
}

async function listJson(prefix, limit = 100) {
  if (useBlob()) {
    const { list } = getBlob();
    const { blobs } = await list({ prefix, limit });
    const out = [];
    for (const b of blobs) {
      try {
        const res = await fetch(b.url + '?t=' + Date.now());
        if (res.ok) out.push(await res.json());
      } catch (e) {}
    }
    return out;
  }
  const dir = path.join(LOCAL_DIR, prefix);
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).slice(0, limit);
  const out = [];
  for (const f of files) {
    try { out.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch (e) {}
  }
  return out;
}

module.exports = { putJson, getJson, listJson, useBlob };
