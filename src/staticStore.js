import { createSeedData, AMENITY_OPTIONS, PRESET_GALLERY } from '../server/seedData.js';

const DB_KEY = 'apnaghar_static_db_v1';
const ADMIN_PASS_KEY = 'apnaghar_static_admin_pass_v1';
const SESSION_KEY = 'apnaghar_static_session_v1';

const makeId = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
const makeRef = (prefix) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  const seeded = createSeedData('static-demo', 'static-salt');
  saveDB(seeded);
  return seeded;
}

function saveDB(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

function getPassword() {
  try {
    return localStorage.getItem(ADMIN_PASS_KEY) || 'Admin@123';
  } catch {
    return 'Admin@123';
  }
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

function checkAuth(token) {
  if (!token) return false;
  try {
    return localStorage.getItem(SESSION_KEY) === token;
  } catch {
    return false;
  }
}

function unauthorized() {
  const err = new Error('Unauthorized. Please sign in as admin.');
  err.status = 401;
  throw err;
}

export async function handleStaticApi(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options.body);
  const token = options.auth ? localStorage.getItem('nestkey_admin_token') || '' : '';
  const path = url.split('?')[0];
  const db = loadDB();

  // Public Meta
  if (path === '/api/meta' && method === 'GET') {
    return {
      settings: { ...db.settings },
      amenityOptions: AMENITY_OPTIONS,
      presetGallery: PRESET_GALLERY,
    };
  }

  // Public Properties
  if (path === '/api/properties' && method === 'GET') {
    const items = db.properties
      .filter((p) => p.status !== 'Draft')
      .sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.createdAt) - new Date(a.createdAt));
    const areas = [...new Set(items.map((p) => p.areaName))].sort();
    return { properties: items, areas, total: items.length };
  }

  // Public Enquiry
  if (path === '/api/enquiries' && method === 'POST') {
    if (!body.name || (!body.phone && !body.email)) {
      throw new Error('Please provide your name and a phone number or email.');
    }
    const linked = body.propertyId ? db.properties.find((p) => p.id === body.propertyId) : null;
    const enquiry = {
      id: makeId('enq'),
      ref: makeRef('ENQ'),
      propertyId: linked ? linked.id : null,
      propertyTitle: linked ? linked.title : body.propertyTitle || 'General Requirement / Callback',
      name: String(body.name).trim(),
      phone: String(body.phone || '').trim(),
      email: String(body.email || '').trim(),
      tenantType: body.tenantType || 'Working Professionals',
      moveInDate: body.moveInDate || '',
      budget: body.budget || '',
      message: body.message || 'Interested in this property. Please share more details.',
      status: 'New',
      adminNotes: '',
      createdAt: new Date().toISOString(),
    };
    db.enquiries.unshift(enquiry);
    saveDB(db);
    return { enquiry };
  }

  // Public Visit
  if (path === '/api/visits' && method === 'POST') {
    const linked = db.properties.find((p) => p.id === body.propertyId);
    if (!linked) throw new Error('Please choose a valid property for the visit.');
    if (!body.name || !body.phone || !body.date || !body.timeSlot) {
      throw new Error('Name, phone number, preferred date, and time slot are required.');
    }
    const visit = {
      id: makeId('vis'),
      ref: makeRef('VIS'),
      propertyId: linked.id,
      propertyTitle: linked.title,
      name: String(body.name).trim(),
      phone: String(body.phone).trim(),
      email: String(body.email || '').trim(),
      visitType: body.visitType === 'Video Tour' ? 'Video Tour' : 'In-Person',
      date: body.date,
      timeSlot: body.timeSlot,
      notes: String(body.notes || '').trim(),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.visits.unshift(visit);
    saveDB(db);
    return { visit };
  }

  // Admin Auth
  if (path === '/api/admin/login' && method === 'POST') {
    if (String(body.email || '').toLowerCase() !== db.admin.email.toLowerCase() || body.password !== getPassword()) {
      const err = new Error('Invalid email or password.');
      err.status = 401;
      throw err;
    }
    const newToken = `static-${makeId('tok')}`;
    localStorage.setItem(SESSION_KEY, newToken);
    return { token: newToken, admin: { email: db.admin.email, name: db.admin.name } };
  }

  if (path === '/api/admin/logout' && method === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }

  // Protected routes below
  if (!checkAuth(token)) unauthorized();

  if (path === '/api/admin/me' && method === 'GET') {
    return { admin: { email: db.admin.email, name: db.admin.name } };
  }

  if (path === '/api/admin/overview' && method === 'GET') {
    const totalProperties = db.properties.length;
    const availableProperties = db.properties.filter((p) => p.status === 'Available').length;
    const rentedProperties = db.properties.filter((p) => p.status === 'Rented').length;
    const reservedProperties = db.properties.filter((p) => p.status === 'Reserved').length;
    const draftProperties = db.properties.filter((p) => p.status === 'Draft').length;
    const byType = {};
    for (const p of db.properties) byType[p.type] = (byType[p.type] || 0) + 1;
    return {
      metrics: {
        totalProperties,
        availableProperties,
        rentedProperties,
        reservedProperties,
        draftProperties,
        newEnquiries: db.enquiries.filter((e) => e.status === 'New').length,
        totalEnquiries: db.enquiries.length,
        pendingVisits: db.visits.filter((v) => v.status === 'Pending' || v.status === 'Confirmed').length,
        totalMonthlyPotential: db.properties
          .filter((p) => p.status !== 'Draft')
          .reduce((sum, p) => sum + (Number(p.rent) || 0), 0),
        occupancyRate:
          totalProperties - draftProperties > 0
            ? Math.round(((rentedProperties + reservedProperties) / (totalProperties - draftProperties)) * 100)
            : 0,
      },
      byType,
      recentEnquiries: db.enquiries.slice(0, 5),
      upcomingVisits: db.visits.slice(0, 5),
    };
  }

  if (path === '/api/admin/properties' && method === 'GET') {
    return { properties: db.properties };
  }

  if (path === '/api/admin/properties' && method === 'POST') {
    const now = new Date().toISOString();
    const property = {
      ...body,
      id: makeId('prop'),
      code: body.code || `NK-${db.properties.length + 101}`,
      createdAt: now,
      updatedAt: now,
    };
    db.properties.unshift(property);
    saveDB(db);
    return { property };
  }

  const propMatch = path.match(/^\/api\/admin\/properties\/([^/]+)$/);
  if (propMatch) {
    const idx = db.properties.findIndex((p) => p.id === propMatch[1]);
    if (idx === -1) throw new Error('Property not found.');
    if (method === 'PUT') {
      db.properties[idx] = { ...db.properties[idx], ...body, id: propMatch[1], updatedAt: new Date().toISOString() };
      saveDB(db);
      return { property: db.properties[idx] };
    }
    if (method === 'PATCH') {
      if (body.status) db.properties[idx].status = body.status;
      if (typeof body.featured === 'boolean') db.properties[idx].featured = body.featured;
      db.properties[idx].updatedAt = new Date().toISOString();
      saveDB(db);
      return { property: db.properties[idx] };
    }
    if (method === 'DELETE') {
      db.properties.splice(idx, 1);
      saveDB(db);
      return { deleted: propMatch[1] };
    }
  }

  if (path === '/api/admin/upload' && method === 'POST') {
    if (!body.dataUrl || !/^data:image\/(?:png|jpeg|jpg|webp);base64,/.test(body.dataUrl)) {
      throw new Error('Only PNG, JPG, or WEBP images are allowed.');
    }
    return { url: body.dataUrl };
  }

  if (path === '/api/admin/enquiries' && method === 'GET') {
    return { enquiries: db.enquiries };
  }

  const enqMatch = path.match(/^\/api\/admin\/enquiries\/([^/]+)$/);
  if (enqMatch) {
    const idx = db.enquiries.findIndex((e) => e.id === enqMatch[1]);
    if (idx === -1) throw new Error('Enquiry not found.');
    if (method === 'PATCH') {
      if (body.status) db.enquiries[idx].status = body.status;
      if (typeof body.adminNotes === 'string') db.enquiries[idx].adminNotes = body.adminNotes;
      saveDB(db);
      return { enquiry: db.enquiries[idx] };
    }
    if (method === 'DELETE') {
      db.enquiries.splice(idx, 1);
      saveDB(db);
      return { deleted: enqMatch[1] };
    }
  }

  if (path === '/api/admin/visits' && method === 'GET') {
    return { visits: db.visits };
  }

  const visMatch = path.match(/^\/api\/admin\/visits\/([^/]+)$/);
  if (visMatch) {
    const idx = db.visits.findIndex((v) => v.id === visMatch[1]);
    if (idx === -1) throw new Error('Visit request not found.');
    if (method === 'PATCH') {
      if (body.status) db.visits[idx].status = body.status;
      if (typeof body.notes === 'string') db.visits[idx].notes = body.notes;
      saveDB(db);
      return { visit: db.visits[idx] };
    }
    if (method === 'DELETE') {
      db.visits.splice(idx, 1);
      saveDB(db);
      return { deleted: visMatch[1] };
    }
  }

  if (path === '/api/admin/settings' && method === 'PUT') {
    db.settings = { ...db.settings, ...body };
    if (body.adminName) db.admin.name = body.adminName;
    saveDB(db);
    return { settings: db.settings, admin: { email: db.admin.email, name: db.admin.name } };
  }

  if (path === '/api/admin/password' && method === 'POST') {
    if (body.currentPassword !== getPassword()) throw new Error('Current password is incorrect.');
    if (!body.newPassword || body.newPassword.length < 6) throw new Error('New password must be at least 6 characters.');
    localStorage.setItem(ADMIN_PASS_KEY, body.newPassword);
    return { ok: true };
  }

  throw new Error(`Unsupported route: ${method} ${path}`);
}
