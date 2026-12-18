import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createSeedData, AMENITY_OPTIONS, PRESET_GALLERY } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? path.join('/tmp', 'apnaghar-data') : path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = IS_VERCEL ? path.join('/tmp', 'apnaghar-uploads') : path.join(ROOT_DIR, 'uploads');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

const PORT = Number(process.env.PORT) || 3001;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---- Password helpers ----
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, expectedHash, salt) {
  if (!password || !expectedHash || !salt) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

// ---- Persistent JSON DB helpers ----
function atomicWriteJSON(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const { hash, salt } = hashPassword('Admin@123');
    const seeded = createSeedData(hash, salt);
    atomicWriteJSON(DB_FILE, seeded);
    return seeded;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(raw);
}

function saveDB() {
  atomicWriteJSON(DB_FILE, db);
}

function loadSessions() {
  if (!fs.existsSync(SESSIONS_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveSessions() {
  atomicWriteJSON(SESSIONS_FILE, sessions);
}

let db = loadDB();
let sessions = loadSessions();

// Clean expired sessions on boot
const nowMs = Date.now();
for (const [token, info] of Object.entries(sessions)) {
  if (!info || info.expiresAt < nowMs) delete sessions[token];
}
saveSessions();

// ---- Utility helpers ----
const makeId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
const makeRef = (prefix) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
const safeStr = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const safeNum = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

function publicSettings() {
  return { ...db.settings };
}

// ---- Stateless HMAC token helpers (works across serverless instances) ----
function getSessionSecret() {
  return process.env.SESSION_SECRET || db?.admin?.passwordHash || 'apna-ghar-local-secret';
}

function createSignedToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload?.expiresAt || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in as admin.' });
  }
  const signed = verifySignedToken(token);
  if (signed) {
    req.adminToken = token;
    req.adminSession = signed;
    return next();
  }
  if (sessions[token] && sessions[token].expiresAt >= Date.now()) {
    req.adminToken = token;
    req.adminSession = sessions[token];
    return next();
  }
  return res.status(401).json({ error: 'Session expired. Please sign in again.' });
}

function sanitizePropertyPayload(body, existing = null) {
  const title = safeStr(body.title, 120);
  const type = safeStr(body.type, 40) || 'Flat';
  const allowedTypes = ['Flat', 'Studio', 'Private Room', 'Shared Room / PG'];
  const allowedStatuses = ['Available', 'Reserved', 'Rented', 'Draft'];

  if (!title) {
    return { error: 'Property title is required.' };
  }

  const images = Array.isArray(body.images)
    ? body.images
        .map((u) => safeStr(u, 2000000))
        .filter(
          (u) =>
            u &&
            (u.startsWith('/') ||
              u.startsWith('http://') ||
              u.startsWith('https://') ||
              /^data:image\/(?:png|jpeg|jpg|webp);base64,/.test(u))
        )
    : existing?.images || ['/images/flat-2bhk.jpg'];

  const amenities = Array.isArray(body.amenities)
    ? [...new Set(body.amenities.map((a) => safeStr(a, 60)).filter(Boolean))]
    : existing?.amenities || [];

  const landmarks = Array.isArray(body.landmarks)
    ? body.landmarks
        .map((l) => ({
          name: safeStr(l?.name, 80),
          distance: safeStr(l?.distance, 30),
        }))
        .filter((l) => l.name)
    : existing?.landmarks || [];

  const status = allowedStatuses.includes(body.status) ? body.status : existing?.status || 'Available';
  const rent = safeNum(body.rent, 0);
  if (rent <= 0) {
    return { error: 'Monthly rent must be greater than 0.' };
  }

  const now = new Date().toISOString();
  const count = db.properties.length + 101;
  return {
    property: {
      id: existing ? existing.id : makeId('prop'),
      code: existing ? existing.code : safeStr(body.code, 20) || `NK-${count}`,
      title,
      type: allowedTypes.includes(type) ? type : 'Flat',
      configuration: safeStr(body.configuration, 40) || '1 BHK',
      areaName: safeStr(body.areaName, 80) || 'Central',
      city: safeStr(body.city, 60) || 'Bengaluru',
      address: safeStr(body.address, 200),
      rent,
      deposit: safeNum(body.deposit, 0),
      maintenance: safeNum(body.maintenance, 0),
      brokerage: safeNum(body.brokerage, 0),
      sqft: safeNum(body.sqft, 0),
      bedrooms: Math.max(0, Math.round(safeNum(body.bedrooms, 1))),
      bathrooms: Math.max(0, Math.round(safeNum(body.bathrooms, 1))),
      floor: safeStr(body.floor, 40),
      facing: safeStr(body.facing, 30),
      furnishing: safeStr(body.furnishing, 40) || 'Fully Furnished',
      parking: safeStr(body.parking, 60),
      preferredTenants: safeStr(body.preferredTenants, 80) || 'All',
      availableFrom: safeStr(body.availableFrom, 20) || now.slice(0, 10),
      status,
      featured: Boolean(body.featured),
      images: images.length ? images : ['/images/flat-2bhk.jpg'],
      amenities,
      landmarks,
      description: safeStr(body.description, 2000),
      houseRules: safeStr(body.houseRules, 800),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    },
  };
}

// ---- Express App ----
const app = express();
app.use(express.json({ limit: '10mb' }));

// Static assets
app.use('/uploads', express.static(UPLOADS_DIR));
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
} else if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// ---- Public API ----
app.get('/api/meta', (_req, res) => {
  res.json({
    settings: publicSettings(),
    amenityOptions: AMENITY_OPTIONS,
    presetGallery: PRESET_GALLERY,
  });
});

app.get('/api/properties', (req, res) => {
  const { q, type, furnishing, status, maxRent, minRent, featured, sort } = req.query;
  let items = db.properties.filter((p) => p.status !== 'Draft');

  if (q && typeof q === 'string') {
    const query = q.trim().toLowerCase();
    items = items.filter((p) =>
      [p.title, p.areaName, p.city, p.address, p.configuration, p.type, p.code]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }
  if (type && type !== 'All') {
    if (type === '1 BHK' || type === '2 BHK' || type === '3 BHK') {
      items = items.filter((p) => p.configuration.toLowerCase().includes(type.toLowerCase()));
    } else {
      items = items.filter((p) => p.type.toLowerCase() === String(type).toLowerCase());
    }
  }
  if (furnishing && furnishing !== 'All') {
    items = items.filter((p) => p.furnishing === furnishing);
  }
  if (status && status !== 'All') {
    items = items.filter((p) => p.status === status);
  }
  if (featured === 'true') {
    items = items.filter((p) => p.featured);
  }
  if (minRent) {
    items = items.filter((p) => p.rent >= Number(minRent));
  }
  if (maxRent) {
    items = items.filter((p) => p.rent <= Number(maxRent));
  }

  switch (sort) {
    case 'price_asc':
      items.sort((a, b) => a.rent - b.rent);
      break;
    case 'price_desc':
      items.sort((a, b) => b.rent - a.rent);
      break;
    case 'area_desc':
      items.sort((a, b) => (b.sqft || 0) - (a.sqft || 0));
      break;
    default:
      items.sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.createdAt) - new Date(a.createdAt));
  }

  const areas = [...new Set(db.properties.filter((p) => p.status !== 'Draft').map((p) => p.areaName))].sort();
  res.json({ properties: items, areas, total: items.length });
});

app.get('/api/properties/:id', (req, res) => {
  const prop = db.properties.find((p) => p.id === req.params.id && p.status !== 'Draft');
  if (!prop) return res.status(404).json({ error: 'Property not found.' });
  res.json({ property: prop });
});

app.post('/api/enquiries', (req, res) => {
  const name = safeStr(req.body.name, 100);
  const phone = safeStr(req.body.phone, 30);
  const email = safeStr(req.body.email, 120);
  const message = safeStr(req.body.message, 1500);

  if (!name || (!phone && !email)) {
    return res.status(400).json({ error: 'Please provide your name and a phone number or email.' });
  }

  const propertyId = safeStr(req.body.propertyId, 60) || null;
  const linkedProp = propertyId ? db.properties.find((p) => p.id === propertyId) : null;

  const enquiry = {
    id: makeId('enq'),
    ref: makeRef('ENQ'),
    propertyId: linkedProp ? linkedProp.id : null,
    propertyTitle: linkedProp ? linkedProp.title : safeStr(req.body.propertyTitle, 120) || 'General Requirement / Callback',
    name,
    phone,
    email,
    tenantType: safeStr(req.body.tenantType, 60) || 'Working Professionals',
    moveInDate: safeStr(req.body.moveInDate, 20),
    budget: safeStr(req.body.budget, 30),
    message: message || 'Interested in this property. Please share more details.',
    status: 'New',
    adminNotes: '',
    createdAt: new Date().toISOString(),
  };

  db.enquiries.unshift(enquiry);
  saveDB();
  res.status(201).json({ enquiry });
});

app.post('/api/visits', (req, res) => {
  const name = safeStr(req.body.name, 100);
  const phone = safeStr(req.body.phone, 30);
  const email = safeStr(req.body.email, 120);
  const date = safeStr(req.body.date, 20);
  const timeSlot = safeStr(req.body.timeSlot, 30);
  const propertyId = safeStr(req.body.propertyId, 60);

  const linkedProp = db.properties.find((p) => p.id === propertyId);
  if (!linkedProp) {
    return res.status(400).json({ error: 'Please choose a valid property for the visit.' });
  }
  if (!name || !phone || !date || !timeSlot) {
    return res.status(400).json({ error: 'Name, phone number, preferred date, and time slot are required.' });
  }

  const visit = {
    id: makeId('vis'),
    ref: makeRef('VIS'),
    propertyId: linkedProp.id,
    propertyTitle: linkedProp.title,
    name,
    phone,
    email,
    visitType: req.body.visitType === 'Video Tour' ? 'Video Tour' : 'In-Person',
    date,
    timeSlot,
    notes: safeStr(req.body.notes, 600),
    status: 'Pending',
    createdAt: new Date().toISOString(),
  };

  db.visits.unshift(visit);
  saveDB();
  res.status(201).json({ visit });
});

// ---- Admin Auth API ----
app.post('/api/admin/login', (req, res) => {
  const email = safeStr(req.body.email, 120).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (email !== db.admin.email.toLowerCase() || !verifyPassword(password, db.admin.passwordHash, db.admin.passwordSalt)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const sessionPayload = {
    email: db.admin.email,
    name: db.admin.name,
    createdAt: Date.now(),
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const token = createSignedToken(sessionPayload);
  sessions[token] = sessionPayload;
  saveSessions();

  res.json({
    token,
    admin: { email: db.admin.email, name: db.admin.name },
  });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  delete sessions[req.adminToken];
  saveSessions();
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (_req, res) => {
  res.json({
    admin: { email: db.admin.email, name: db.admin.name },
  });
});

// ---- Admin Overview ----
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalProperties = db.properties.length;
  const availableProperties = db.properties.filter((p) => p.status === 'Available').length;
  const rentedProperties = db.properties.filter((p) => p.status === 'Rented').length;
  const reservedProperties = db.properties.filter((p) => p.status === 'Reserved').length;
  const draftProperties = db.properties.filter((p) => p.status === 'Draft').length;
  const newEnquiries = db.enquiries.filter((e) => e.status === 'New').length;
  const totalEnquiries = db.enquiries.length;
  const pendingVisits = db.visits.filter((v) => v.status === 'Pending' || v.status === 'Confirmed').length;
  const totalMonthlyPotential = db.properties
    .filter((p) => p.status !== 'Draft')
    .reduce((sum, p) => sum + (Number(p.rent) || 0), 0);

  const byType = {};
  for (const p of db.properties) {
    byType[p.type] = (byType[p.type] || 0) + 1;
  }

  res.json({
    metrics: {
      totalProperties,
      availableProperties,
      rentedProperties,
      reservedProperties,
      draftProperties,
      newEnquiries,
      totalEnquiries,
      pendingVisits,
      totalMonthlyPotential,
      occupancyRate:
        totalProperties - draftProperties > 0
          ? Math.round(((rentedProperties + reservedProperties) / (totalProperties - draftProperties)) * 100)
          : 0,
    },
    byType,
    recentEnquiries: db.enquiries.slice(0, 5),
    upcomingVisits: db.visits.slice(0, 5),
  });
});

// ---- Admin Properties CRUD ----
app.get('/api/admin/properties', requireAdmin, (_req, res) => {
  res.json({ properties: db.properties });
});

app.post('/api/admin/properties', requireAdmin, (req, res) => {
  const { property, error } = sanitizePropertyPayload(req.body);
  if (error) return res.status(400).json({ error });
  db.properties.unshift(property);
  saveDB();
  res.status(201).json({ property });
});

app.put('/api/admin/properties/:id', requireAdmin, (req, res) => {
  const idx = db.properties.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Property not found.' });
  const { property, error } = sanitizePropertyPayload(req.body, db.properties[idx]);
  if (error) return res.status(400).json({ error });
  db.properties[idx] = property;
  saveDB();
  res.json({ property });
});

app.patch('/api/admin/properties/:id', requireAdmin, (req, res) => {
  const prop = db.properties.find((p) => p.id === req.params.id);
  if (!prop) return res.status(404).json({ error: 'Property not found.' });
  const allowedStatuses = ['Available', 'Reserved', 'Rented', 'Draft'];
  if (typeof req.body.status === 'string' && allowedStatuses.includes(req.body.status)) {
    prop.status = req.body.status;
  }
  if (typeof req.body.featured === 'boolean') {
    prop.featured = req.body.featured;
  }
  prop.updatedAt = new Date().toISOString();
  saveDB();
  res.json({ property: prop });
});

app.delete('/api/admin/properties/:id', requireAdmin, (req, res) => {
  const idx = db.properties.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Property not found.' });
  const [removed] = db.properties.splice(idx, 1);
  saveDB();
  res.json({ deleted: removed.id });
});

// ---- Admin Image Upload (Base64 Data URL) ----
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  const { dataUrl } = req.body || {};
  if (typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Missing image payload.' });
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Only PNG, JPG, or WEBP images are allowed.' });
  }
  const mime = match[1];
  const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image must be 5 MB or smaller.' });
  }
  if (IS_VERCEL) {
    if (buffer.length > 1.5 * 1024 * 1024) {
      return res.status(400).json({ error: 'On hosted demo, please upload images under 1.5 MB or paste an image URL.' });
    }
    return res.status(201).json({ url: dataUrl });
  }
  const filename = `prop-${crypto.randomUUID()}${ext}`;
  const dest = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(dest, buffer);
  res.status(201).json({ url: `/uploads/${filename}` });
});

// ---- Admin Enquiries ----
app.get('/api/admin/enquiries', requireAdmin, (_req, res) => {
  res.json({ enquiries: db.enquiries });
});

app.patch('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
  const enq = db.enquiries.find((e) => e.id === req.params.id);
  if (!enq) return res.status(404).json({ error: 'Enquiry not found.' });
  const allowed = ['New', 'Contacted', 'Visit Scheduled', 'Closed'];
  if (typeof req.body.status === 'string' && allowed.includes(req.body.status)) {
    enq.status = req.body.status;
  }
  if (typeof req.body.adminNotes === 'string') {
    enq.adminNotes = safeStr(req.body.adminNotes, 1000);
  }
  saveDB();
  res.json({ enquiry: enq });
});

app.delete('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
  const idx = db.enquiries.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Enquiry not found.' });
  db.enquiries.splice(idx, 1);
  saveDB();
  res.json({ deleted: req.params.id });
});

// ---- Admin Visits ----
app.get('/api/admin/visits', requireAdmin, (_req, res) => {
  res.json({ visits: db.visits });
});

app.patch('/api/admin/visits/:id', requireAdmin, (req, res) => {
  const visit = db.visits.find((v) => v.id === req.params.id);
  if (!visit) return res.status(404).json({ error: 'Visit request not found.' });
  const allowed = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
  if (typeof req.body.status === 'string' && allowed.includes(req.body.status)) {
    visit.status = req.body.status;
  }
  if (typeof req.body.notes === 'string') {
    visit.notes = safeStr(req.body.notes, 600);
  }
  if (typeof req.body.date === 'string' && req.body.date.trim()) {
    visit.date = safeStr(req.body.date, 20);
  }
  if (typeof req.body.timeSlot === 'string' && req.body.timeSlot.trim()) {
    visit.timeSlot = safeStr(req.body.timeSlot, 30);
  }
  saveDB();
  res.json({ visit });
});

app.delete('/api/admin/visits/:id', requireAdmin, (req, res) => {
  const idx = db.visits.findIndex((v) => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Visit request not found.' });
  db.visits.splice(idx, 1);
  saveDB();
  res.json({ deleted: req.params.id });
});

// ---- Admin Settings & Password ----
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const allowed = [
    'brandName',
    'tagline',
    'heroTitle',
    'heroSubtitle',
    'currencySymbol',
    'phone',
    'whatsapp',
    'email',
    'officeAddress',
    'officeHours',
  ];
  for (const key of allowed) {
    if (typeof req.body[key] === 'string') {
      db.settings[key] = safeStr(req.body[key], 300);
    }
  }
  if (typeof req.body.adminName === 'string' && req.body.adminName.trim()) {
    db.admin.name = safeStr(req.body.adminName, 80);
  }
  saveDB();
  res.json({ settings: publicSettings(), admin: { email: db.admin.email, name: db.admin.name } });
});

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
  if (!verifyPassword(currentPassword, db.admin.passwordHash, db.admin.passwordSalt)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const { hash, salt } = hashPassword(newPassword);
  db.admin.passwordHash = hash;
  db.admin.passwordSalt = salt;
  db.admin.updatedAt = new Date().toISOString();
  saveDB();
  res.json({ ok: true });
});

// SPA Fallback for client routes (/admin, /property/:id, etc.)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  const indexFile = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
  }
  next();
});

if (!IS_VERCEL) {
  app.listen(PORT, () => {
    console.log(`Apna Ghar server running on http://localhost:${PORT}`);
  });
}

export default app;
