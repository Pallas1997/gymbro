// Lee una planilla de Google Sheets que esté compartida como "Cualquier persona con el vínculo".
// Se hace desde el servidor porque el navegador no puede descargarla directo (Google lo bloquea).
const ID_RE = /^[\w-]{20,100}$/;

function fail(status, message) { const e = new Error(message); e.status = status; return e }

async function readSheet(id, gid) {
  if (!ID_RE.test(id || '')) throw fail(400, 'Ese link no parece de Google Sheets');
  const g = /^\d{1,12}$/.test(gid || '') ? gid : '';
  const url = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${g ? '&gid=' + g : ''}`;
  const c = new AbortController(), to = setTimeout(() => c.abort(), 20000);
  let r;
  try { r = await fetch(url, { redirect: 'follow', signal: c.signal }) }
  catch (e) { throw fail(502, 'Google no respondió, probá de nuevo') }
  finally { clearTimeout(to) }
  const type = r.headers.get('content-type') || '';
  if (r.status === 404) throw fail(404, 'No encontré esa planilla');
  if (!r.ok || type.includes('text/html')) throw fail(403, 'La planilla no es pública. En Google Sheets tocá Compartir → "Cualquier persona con el vínculo" → Lector.');
  const text = await r.text();
  if (text.length > 2 * 1024 * 1024) throw fail(413, 'La planilla es demasiado grande');
  return { text, title: await readTitle(id) };
}

async function readTitle(id) {
  try {
    const c = new AbortController(), to = setTimeout(() => c.abort(), 8000);
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/edit`, { signal: c.signal });
    clearTimeout(to);
    const html = await r.text();
    const m = html.match(/<title>([^<]+)<\/title>/i);
    if (!m) return '';
    return m[1].replace(/\s*-\s*(Hojas de cálculo de Google|Google Sheets|Google Drive).*$/i, '').trim().slice(0, 80);
  } catch (e) { return '' }
}

module.exports = { readSheet };
