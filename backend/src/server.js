require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { pool, init } = require('./db');
const { sign, requireAuth } = require('./auth');
const { readSheet } = require('./sheets');

const app = express();
app.set('trust proxy', 1); // Render pone un proxy adelante

const origins = (process.env.FRONTEND_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({ origin: (o, cb) => cb(null, !o || origins.length === 0 || origins.includes(o)) }));
app.use(express.json({ limit: '1mb' }));

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { error: 'Demasiados intentos, probá en unos minutos' } });
const sheetLimit = rateLimit({ windowMs: 60 * 1000, max: 10, message: { error: 'Demasiadas importaciones seguidas, esperá un minuto' } });
const emailOk = e => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
const docIdOk = id => typeof id === 'string' && /^[\w.:-]{1,60}$/.test(id);

app.get('/health', (req, res) => res.json({ ok: true }));

// ---------- cuentas ----------
app.post('/api/auth/register', authLimit, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
    if (!emailOk(email)) return res.status(400).json({ error: 'Email inválido' });
    if (password.length < 6) return res.status(400).json({ error: 'La contraseña tiene que tener al menos 6 caracteres' });
    const hash = await bcrypt.hash(password, 10);
    const r = await pool.query('INSERT INTO gb_users (email, pass_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id, email', [email, hash]);
    if (!r.rows.length) return res.status(409).json({ error: 'Ya existe una cuenta con ese email' });
    res.status(201).json({ token: sign(r.rows[0]), email });
  } catch (e) { next(e) }
});

app.post('/api/auth/login', authLimit, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
    const r = await pool.query('SELECT id, email, pass_hash FROM gb_users WHERE email = $1', [email]);
    const u = r.rows[0];
    if (!u || !(await bcrypt.compare(password, u.pass_hash))) return res.status(401).json({ error: 'Email o contraseña incorrectos' });
    res.json({ token: sign(u), email: u.email });
  } catch (e) { next(e) }
});

app.get('/api/me', requireAuth, (req, res) => res.json({ email: req.user.email }));

// ---------- datos: un documento por día (d-AAAA-MM-DD) y uno de perfil ----------
app.get('/api/docs', requireAuth, async (req, res, next) => {
  try {
    const r = await pool.query('SELECT id, data FROM gb_docs WHERE user_id = $1', [req.user.uid]);
    const docs = {};
    r.rows.forEach(x => { docs[x.id] = x.data });
    res.json({ docs });
  } catch (e) { next(e) }
});

app.put('/api/docs/:id', requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id, d = req.body && req.body.data;
    if (!docIdOk(id)) return res.status(400).json({ error: 'Identificador inválido' });
    if (!d || typeof d !== 'object' || Array.isArray(d)) return res.status(400).json({ error: 'Datos con formato inválido' });
    if (JSON.stringify(d).length > 256 * 1024) return res.status(413).json({ error: 'Documento demasiado grande' });
    await pool.query(
      `INSERT INTO gb_docs (user_id, id, data, updated_at) VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [req.user.uid, id, d]);
    res.json({ ok: true });
  } catch (e) { next(e) }
});

app.delete('/api/docs/:id', requireAuth, async (req, res, next) => {
  try {
    if (!docIdOk(req.params.id)) return res.status(400).json({ error: 'Identificador inválido' });
    await pool.query('DELETE FROM gb_docs WHERE user_id = $1 AND id = $2', [req.user.uid, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e) }
});

// ---------- leer una planilla de Google Sheets compartida con link ----------
app.get('/api/sheet/:id', requireAuth, sheetLimit, async (req, res) => {
  try {
    const r = await readSheet(req.params.id, req.query.gid);
    res.json(r);
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message || 'No pude leer la planilla' });
  }
});

app.use((req, res) => res.status(404).json({ error: 'No encontrado' }));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Error interno del servidor' }) });

const PORT = process.env.PORT || 3000;
init()
  .then(() => app.listen(PORT, () => console.log('API de GymBro escuchando en el puerto ' + PORT)))
  .catch(e => { console.error('No pude conectar con la base de datos:', e.message); process.exit(1) });
