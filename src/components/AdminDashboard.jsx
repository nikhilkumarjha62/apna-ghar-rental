import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  LayoutDashboard,
  Building2,
  MessageSquare,
  CalendarDays,
  Settings,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Star,
  Download,
  ExternalLink,
  Copy,
  Phone,
  Mail,
  Search,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, formatMoney, formatDate, exportCSV, setAdminToken, assetUrl } from '../api.js';
import AdminPropertyForm from './AdminPropertyForm.jsx';

function statusClass(status) {
  return `badge-${(status || '').toLowerCase().replace(/\s+/g, '-')}`;
}

export default function AdminDashboard({
  admin,
  settings,
  amenityOptions,
  presetGallery,
  onSettingsUpdated,
  onBackHome,
  onLogout,
  onNotify,
}) {
  const [section, setSection] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [properties, setProperties] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [propQuery, setPropQuery] = useState('');
  const [propStatusFilter, setPropStatusFilter] = useState('All');
  const [enqFilter, setEnqFilter] = useState('All');
  const [visitFilter, setVisitFilter] = useState('All');

  // Form modal
  const [editingProperty, setEditingProperty] = useState(null);
  const [showPropertyForm, setShowPropertyForm] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState({ ...settings, adminName: admin?.name || '' });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  const sym = settings.currencySymbol || '₹';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, pr, en, vi] = await Promise.all([
        apiRequest('/api/admin/overview', { auth: true }),
        apiRequest('/api/admin/properties', { auth: true }),
        apiRequest('/api/admin/enquiries', { auth: true }),
        apiRequest('/api/admin/visits', { auth: true }),
      ]);
      setOverview(ov);
      setProperties(pr.properties || []);
      setEnquiries(en.enquiries || []);
      setVisits(vi.visits || []);
    } catch (err) {
      if (err.status === 401) {
        setAdminToken('');
        onLogout();
      } else {
        onNotify(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [onLogout, onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setSettingsForm({ ...settings, adminName: admin?.name || '' });
  }, [settings, admin]);

  const newEnqCount = enquiries.filter((e) => e.status === 'New').length;
  const pendingVisitCount = visits.filter((v) => v.status === 'Pending').length;

  async function handleQuickStatus(prop, newStatus) {
    try {
      await apiRequest(`/api/admin/properties/${prop.id}`, {
        method: 'PATCH',
        auth: true,
        body: { status: newStatus },
      });
      onNotify(`${prop.code} marked as ${newStatus}`);
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleToggleFeatured(prop) {
    try {
      await apiRequest(`/api/admin/properties/${prop.id}`, {
        method: 'PATCH',
        auth: true,
        body: { featured: !prop.featured },
      });
      onNotify(!prop.featured ? 'Marked as featured' : 'Removed from featured');
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDeleteProperty(prop) {
    if (!window.confirm(`Delete "${prop.title}" (${prop.code}) permanently?`)) return;
    try {
      await apiRequest(`/api/admin/properties/${prop.id}`, { method: 'DELETE', auth: true });
      onNotify('Property deleted.');
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDuplicateProperty(prop) {
    try {
      const { id, code, createdAt, updatedAt, ...rest } = prop;
      await apiRequest('/api/admin/properties', {
        method: 'POST',
        auth: true,
        body: { ...rest, title: `${prop.title} (Copy)`, status: 'Draft', featured: false },
      });
      onNotify('Property duplicated as Draft.');
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleUpdateEnquiry(enq, patch) {
    try {
      const { enquiry } = await apiRequest(`/api/admin/enquiries/${enq.id}`, {
        method: 'PATCH',
        auth: true,
        body: patch,
      });
      setEnquiries((prev) => prev.map((e) => (e.id === enq.id ? enquiry : e)));
      if (patch.status) {
        onNotify(`Enquiry ${enq.ref} updated to ${patch.status}`);
      } else {
        onNotify('Note saved.');
      }
      const ov = await apiRequest('/api/admin/overview', { auth: true });
      setOverview(ov);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDeleteEnquiry(enq) {
    if (!window.confirm(`Delete enquiry ${enq.ref} from ${enq.name}?`)) return;
    try {
      await apiRequest(`/api/admin/enquiries/${enq.id}`, { method: 'DELETE', auth: true });
      onNotify('Enquiry deleted.');
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleUpdateVisit(visit, patch) {
    try {
      const { visit: updated } = await apiRequest(`/api/admin/visits/${visit.id}`, {
        method: 'PATCH',
        auth: true,
        body: patch,
      });
      setVisits((prev) => prev.map((v) => (v.id === visit.id ? updated : v)));
      onNotify(`Visit ${visit.ref} updated to ${updated.status}`);
      const ov = await apiRequest('/api/admin/overview', { auth: true });
      setOverview(ov);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDeleteVisit(visit) {
    if (!window.confirm(`Delete visit request ${visit.ref}?`)) return;
    try {
      await apiRequest(`/api/admin/visits/${visit.id}`, { method: 'DELETE', auth: true });
      onNotify('Visit deleted.');
      loadAll();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        auth: true,
        body: settingsForm,
      });
      onSettingsUpdated(res.settings, res.admin);
      onNotify('Site settings saved!');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/password', {
        method: 'POST',
        auth: true,
        body: pwdForm,
      });
      setPwdForm({ currentPassword: '', newPassword: '' });
      onNotify('Admin password updated successfully.');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  const filteredProps = properties.filter((p) => {
    const matchesStatus = propStatusFilter === 'All' || p.status === propStatusFilter;
    const q = propQuery.trim().toLowerCase();
    const matchesQ = !q || [p.title, p.code, p.areaName, p.city, p.type, p.configuration].join(' ').toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const filteredEnquiries = enquiries.filter((e) => enqFilter === 'All' || e.status === enqFilter);
  const filteredVisits = visits.filter((v) => visitFilter === 'All' || v.status === visitFilter);

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="brand-mark">
            <Home size={19} />
          </span>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, color: '#fff' }}>
              {settings.brandName || 'Apna Ghar'}
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.55)' }}>Admin Console</div>
          </div>
        </div>

        <nav className="admin-nav">
          <button className={`admin-nav-btn ${section === 'overview' ? 'active' : ''}`} onClick={() => setSection('overview')}>
            <span className="admin-nav-left"><LayoutDashboard size={17} /> Overview</span>
          </button>
          <button className={`admin-nav-btn ${section === 'properties' ? 'active' : ''}`} onClick={() => setSection('properties')}>
            <span className="admin-nav-left"><Building2 size={17} /> Properties</span>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{properties.length}</span>
          </button>
          <button className={`admin-nav-btn ${section === 'enquiries' ? 'active' : ''}`} onClick={() => setSection('enquiries')}>
            <span className="admin-nav-left"><MessageSquare size={17} /> Enquiries</span>
            {newEnqCount > 0 && <span className="count-pill">{newEnqCount}</span>}
          </button>
          <button className={`admin-nav-btn ${section === 'visits' ? 'active' : ''}`} onClick={() => setSection('visits')}>
            <span className="admin-nav-left"><CalendarDays size={17} /> Visit Requests</span>
            {pendingVisitCount > 0 && <span className="count-pill" style={{ background: 'var(--amber)' }}>{pendingVisitCount}</span>}
          </button>
          <button className={`admin-nav-btn ${section === 'settings' ? 'active' : ''}`} onClick={() => setSection('settings')}>
            <span className="admin-nav-left"><Settings size={17} /> Settings</span>
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <button className="admin-nav-btn" onClick={onBackHome}>
            <span className="admin-nav-left"><ExternalLink size={16} /> View Live Site</span>
          </button>
          <button
            className="admin-nav-btn"
            onClick={async () => {
              try {
                await apiRequest('/api/admin/logout', { method: 'POST', auth: true });
              } catch {
                // ignore logout error
              }
              setAdminToken('');
              onLogout();
            }}
          >
            <span className="admin-nav-left"><LogOut size={16} /> Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <div>
            <h1>
              {section === 'overview' && 'Dashboard Overview'}
              {section === 'properties' && 'Manage Properties'}
              {section === 'enquiries' && 'Enquiries Inbox'}
              {section === 'visits' && 'Visit Requests'}
              {section === 'settings' && 'Business Settings'}
            </h1>
            <p style={{ margin: '4px 0 0', color: 'var(--ink-muted)', fontSize: 14 }}>
              Signed in as {admin?.name || 'Admin'} ({admin?.email})
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary btn-sm" onClick={loadAll} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingProperty(null);
                setShowPropertyForm(true);
              }}
            >
              <Plus size={15} /> Add Property
            </button>
          </div>
        </div>

        {/* ---------- OVERVIEW ---------- */}
        {section === 'overview' && overview && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Total Listings <Building2 size={16} color="var(--accent)" /></div>
                <div className="kpi-value">{overview.metrics.totalProperties}</div>
                <div className="kpi-sub">
                  {overview.metrics.availableProperties} available · {overview.metrics.reservedProperties} reserved · {overview.metrics.rentedProperties} rented
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">New Enquiries <MessageSquare size={16} color="var(--blue)" /></div>
                <div className="kpi-value">{overview.metrics.newEnquiries}</div>
                <div className="kpi-sub">{overview.metrics.totalEnquiries} total enquiries received</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Active Visits <CalendarDays size={16} color="var(--amber)" /></div>
                <div className="kpi-value">{overview.metrics.pendingVisits}</div>
                <div className="kpi-sub">Pending & confirmed tours</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly Rent Roll</div>
                <div className="kpi-value">{formatMoney(overview.metrics.totalMonthlyPotential, sym)}</div>
                <div className="kpi-sub">{overview.metrics.occupancyRate}% occupancy rate</div>
              </div>
            </div>

            <div className="admin-grid-2">
              <div className="admin-panel">
                <div className="admin-panel-head">
                  <h3>Recent Enquiries</h3>
                  <button className="btn btn-ghost btn-sm" onClick={() => setSection('enquiries')}>View all</button>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Visitor</th>
                        <th>Property</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.recentEnquiries.map((e) => (
                        <tr key={e.id}>
                          <td>
                            <strong>{e.name}</strong>
                            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{e.phone || e.email}</div>
                          </td>
                          <td>
                            <div>{e.propertyTitle}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ink-soft)' }}>{e.ref} · {formatDate(e.createdAt)}</div>
                          </td>
                          <td><span className={`badge ${statusClass(e.status)}`}>{e.status}</span></td>
                        </tr>
                      ))}
                      {!overview.recentEnquiries.length && (
                        <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--ink-soft)' }}>No enquiries yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="admin-panel">
                  <div className="admin-panel-head">
                    <h3>Inventory by Type</h3>
                  </div>
                  <div className="admin-panel-body">
                    {Object.entries(overview.byType).map(([type, count]) => {
                      const rawPct = overview.metrics.totalProperties
                        ? (count / overview.metrics.totalProperties) * 100
                        : 0;
                      const pctLabel = Number.isInteger(rawPct) ? `${rawPct}%` : `${rawPct.toFixed(1)}%`;
                      return (
                        <div className="bar-row" key={type}>
                          <div className="bar-meta">
                            <span>{type}</span>
                            <span>{count} ({pctLabel})</span>
                          </div>
                          <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${rawPct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="admin-panel">
                  <div className="admin-panel-head">
                    <h3>Upcoming Visits</h3>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSection('visits')}>Manage</button>
                  </div>
                  <div className="admin-panel-body" style={{ display: 'grid', gap: 12 }}>
                    {overview.upcomingVisits.slice(0, 4).map((v) => (
                      <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                        <div>
                          <strong style={{ fontSize: 13.5 }}>{v.name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{v.visitType} · {formatDate(v.date)} at {v.timeSlot}</div>
                        </div>
                        <span className={`badge ${statusClass(v.status)}`}>{v.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ---------- PROPERTIES ---------- */}
        {section === 'properties' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
                <div style={{ position: 'relative', minWidth: 240, flex: '0 1 320px' }}>
                  <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-soft)' }} />
                  <input
                    className="input"
                    style={{ paddingLeft: 36 }}
                    placeholder="Search title, code, area..."
                    value={propQuery}
                    onChange={(e) => setPropQuery(e.target.value)}
                  />
                </div>
                <select className="select" style={{ width: 160 }} value={propStatusFilter} onChange={(e) => setPropStatusFilter(e.target.value)}>
                  <option value="All">All Statuses</option>
                  <option value="Available">Available</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Rented">Rented</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  exportCSV(
                    'apnaghar-properties.csv',
                    properties.map((p) => ({
                      Code: p.code,
                      Title: p.title,
                      Type: p.type,
                      Configuration: p.configuration,
                      Area: p.areaName,
                      City: p.city,
                      Rent: p.rent,
                      Deposit: p.deposit,
                      Status: p.status,
                      Furnishing: p.furnishing,
                    }))
                  )
                }
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Type</th>
                    <th>Rent / Deposit</th>
                    <th>Status</th>
                    <th>Featured</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProps.map((prop) => (
                    <tr key={prop.id}>
                      <td>
                        <div className="table-prop-cell">
                          <img className="table-thumb" src={assetUrl(prop.images?.[0] || '/images/flat-2bhk.jpg')} alt={prop.title} />
                          <div>
                            <strong>{prop.title}</strong>
                            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                              {prop.code} · {prop.areaName}, {prop.city}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{prop.type}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{prop.configuration}</div>
                      </td>
                      <td>
                        <strong>{formatMoney(prop.rent, sym)}</strong>
                        <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Dep {formatMoney(prop.deposit, sym)}</div>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ padding: '6px 10px', width: 126, fontSize: 13 }}
                          value={prop.status}
                          onChange={(e) => handleQuickStatus(prop, e.target.value)}
                        >
                          <option value="Available">Available</option>
                          <option value="Reserved">Reserved</option>
                          <option value="Rented">Rented</option>
                          <option value="Draft">Draft</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost btn-icon"
                          onClick={() => handleToggleFeatured(prop)}
                          title={prop.featured ? 'Remove featured' : 'Mark featured'}
                        >
                          <Star size={17} fill={prop.featured ? '#c66a46' : 'none'} color={prop.featured ? '#c66a46' : '#7b8689'} />
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="btn btn-secondary btn-icon"
                            style={{ width: 32, height: 32 }}
                            title="Edit"
                            onClick={() => {
                              setEditingProperty(prop);
                              setShowPropertyForm(true);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="btn btn-secondary btn-icon"
                            style={{ width: 32, height: 32 }}
                            title="Duplicate"
                            onClick={() => handleDuplicateProperty(prop)}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            className="btn btn-danger btn-icon"
                            style={{ width: 32, height: 32 }}
                            title="Delete"
                            onClick={() => handleDeleteProperty(prop)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!filteredProps.length && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-soft)', padding: 28 }}>No matching properties found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------- ENQUIRIES ---------- */}
        {section === 'enquiries' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <div className="chip-group">
                {['All', 'New', 'Contacted', 'Visit Scheduled', 'Closed'].map((st) => (
                  <button
                    key={st}
                    className={`chip ${enqFilter === st ? 'active' : ''}`}
                    onClick={() => setEnqFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  exportCSV(
                    'apnaghar-enquiries.csv',
                    enquiries.map((e) => ({
                      Ref: e.ref,
                      Date: formatDate(e.createdAt),
                      Name: e.name,
                      Phone: e.phone,
                      Email: e.email,
                      Property: e.propertyTitle,
                      TenantType: e.tenantType,
                      MoveIn: e.moveInDate,
                      Status: e.status,
                      Message: e.message,
                      AdminNotes: e.adminNotes,
                    }))
                  )
                }
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Lead Details</th>
                    <th>Property & Move-in</th>
                    <th>Message & Notes</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEnquiries.map((enq) => (
                    <tr key={enq.id}>
                      <td style={{ minWidth: 190 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>{enq.ref}</div>
                        <strong>{enq.name}</strong>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                          {enq.phone && (
                            <a href={`tel:${enq.phone}`} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Phone size={12} /> {enq.phone}
                            </a>
                          )}
                          {enq.email && (
                            <a href={`mailto:${enq.email}`} style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                              <Mail size={12} /> {enq.email}
                            </a>
                          )}
                        </div>
                      </td>
                      <td style={{ minWidth: 200 }}>
                        <strong>{enq.propertyTitle}</strong>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>
                          {enq.tenantType} {enq.budget ? `· Budget ${formatMoney(enq.budget, sym)}` : ''}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                          Move-in: {enq.moveInDate ? formatDate(enq.moveInDate) : 'Flexible'} · Raised {formatDate(enq.createdAt)}
                        </div>
                      </td>
                      <td style={{ minWidth: 260, maxWidth: 340 }}>
                        <p style={{ margin: '0 0 8px', fontSize: 13 }}>{enq.message}</p>
                        <input
                          className="input"
                          style={{ padding: '6px 10px', fontSize: 12.5 }}
                          placeholder="Add internal note (blur to save)..."
                          defaultValue={enq.adminNotes}
                          onBlur={(e) => {
                            if (e.target.value !== enq.adminNotes) {
                              handleUpdateEnquiry(enq, { adminNotes: e.target.value });
                            }
                          }}
                        />
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ padding: '6px 10px', width: 148, fontSize: 13 }}
                          value={enq.status}
                          onChange={(e) => handleUpdateEnquiry(enq, { status: e.target.value })}
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Visit Scheduled">Visit Scheduled</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-danger btn-icon"
                          style={{ width: 32, height: 32 }}
                          onClick={() => handleDeleteEnquiry(enq)}
                          title="Delete enquiry"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!filteredEnquiries.length && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-soft)', padding: 28 }}>No enquiries in this status.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------- VISITS ---------- */}
        {section === 'visits' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <div className="chip-group">
                {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    className={`chip ${visitFilter === st ? 'active' : ''}`}
                    onClick={() => setVisitFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  exportCSV(
                    'apnaghar-visits.csv',
                    visits.map((v) => ({
                      Ref: v.ref,
                      Date: v.date,
                      Slot: v.timeSlot,
                      Mode: v.visitType,
                      Property: v.propertyTitle,
                      Visitor: v.name,
                      Phone: v.phone,
                      Email: v.email,
                      Status: v.status,
                      Notes: v.notes,
                    }))
                  )
                }
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Visitor</th>
                    <th>Property</th>
                    <th>Schedule</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVisits.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>{v.ref}</div>
                        <strong>{v.name}</strong>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{v.phone}</div>
                      </td>
                      <td>
                        <strong>{v.propertyTitle}</strong>
                        <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{v.visitType}</div>
                      </td>
                      <td>
                        <strong>{formatDate(v.date)}</strong>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{v.timeSlot}</div>
                      </td>
                      <td style={{ maxWidth: 260, fontSize: 13, color: 'var(--ink-muted)' }}>
                        {v.notes || '—'}
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ padding: '6px 10px', width: 136, fontSize: 13 }}
                          value={v.status}
                          onChange={(e) => handleUpdateVisit(v, { status: e.target.value })}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-danger btn-icon"
                          style={{ width: 32, height: 32 }}
                          onClick={() => handleDeleteVisit(v)}
                          title="Delete visit"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!filteredVisits.length && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-soft)', padding: 28 }}>No visit requests found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------- SETTINGS ---------- */}
        {section === 'settings' && (
          <div className="admin-grid-2">
            <form className="admin-panel" onSubmit={handleSaveSettings}>
              <div className="admin-panel-head">
                <h3>Storefront & Contact Settings</h3>
              </div>
              <div className="admin-panel-body form-grid">
                <div className="form-row-2">
                  <div className="field">
                    <label>Brand Name</label>
                    <input
                      className="input"
                      value={settingsForm.brandName || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, brandName: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Currency Symbol</label>
                    <select
                      className="select"
                      value={settingsForm.currencySymbol || '₹'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, currencySymbol: e.target.value })}
                    >
                      <option value="₹">₹ (INR)</option>
                      <option value="$">$ (USD)</option>
                      <option value="£">£ (GBP)</option>
                      <option value="€">€ (EUR)</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label>Hero Headline</label>
                  <input
                    className="input"
                    value={settingsForm.heroTitle || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroTitle: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Hero Subtitle</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 72 }}
                    value={settingsForm.heroSubtitle || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value })}
                  />
                </div>
                <div className="form-row-2">
                  <div className="field">
                    <label>Phone Number</label>
                    <input
                      className="input"
                      value={settingsForm.phone || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>WhatsApp (digits with country code)</label>
                    <input
                      className="input"
                      placeholder="918877799596"
                      value={settingsForm.whatsapp || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-row-2">
                  <div className="field">
                    <label>Contact Email</label>
                    <input
                      className="input"
                      type="email"
                      value={settingsForm.email || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Admin Display Name</label>
                    <input
                      className="input"
                      value={settingsForm.adminName || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, adminName: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Office Address</label>
                  <input
                    className="input"
                    value={settingsForm.officeAddress || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, officeAddress: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Office Hours</label>
                  <input
                    className="input"
                    value={settingsForm.officeHours || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, officeHours: e.target.value })}
                  />
                </div>
                <div>
                  <button className="btn btn-primary" type="submit" disabled={savingSettings}>
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </form>

            <form className="admin-panel" style={{ alignSelf: 'start' }} onSubmit={handleChangePassword}>
              <div className="admin-panel-head">
                <h3>Security — Change Password</h3>
              </div>
              <div className="admin-panel-body form-grid">
                <div className="field">
                  <label>Current Password</label>
                  <input
                    className="input"
                    type="password"
                    required
                    value={pwdForm.currentPassword}
                    onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>New Password (min 6 characters)</label>
                  <input
                    className="input"
                    type="password"
                    required
                    minLength={6}
                    value={pwdForm.newPassword}
                    onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  />
                </div>
                <div>
                  <button className="btn btn-secondary" type="submit">Update Password</button>
                </div>
              </div>
            </form>
          </div>
        )}
      </main>

      {showPropertyForm && (
        <AdminPropertyForm
          property={editingProperty}
          amenityOptions={amenityOptions}
          presetGallery={presetGallery}
          onClose={() => {
            setShowPropertyForm(false);
            setEditingProperty(null);
          }}
          onNotify={onNotify}
          onSave={(_prop, wasEdit) => {
            setShowPropertyForm(false);
            setEditingProperty(null);
            onNotify(wasEdit ? 'Property updated!' : 'New property published!');
            loadAll();
          }}
        />
      )}
    </div>
  );
}
