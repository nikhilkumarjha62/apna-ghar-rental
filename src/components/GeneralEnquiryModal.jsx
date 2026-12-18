import React, { useState } from 'react';
import { X, CheckCircle2, Trash2, MapPin, MessageCircle, Phone } from 'lucide-react';
import { apiRequest, formatMoney, assetUrl } from '../api.js';

export function GeneralEnquiryModal({ settings, onClose, onNotify }) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    tenantType: 'Working Professionals',
    budget: '',
    moveInDate: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refCode, setRefCode] = useState('');
  const [waUrl, setWaUrl] = useState('');

  const waDigits = (settings.whatsapp || '918877799596').replace(/\D/g, '');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { enquiry } = await apiRequest('/api/enquiries', {
        method: 'POST',
        body: {
          propertyId: null,
          propertyTitle: 'General Requirement / Callback',
          ...form,
        },
      });
      setRefCode(enquiry.ref);
      const summary = [
        `Hello ${settings.brandName || 'Apna Ghar'}! General Enquiry (${enquiry.ref})`,
        `Name: ${form.name}`,
        `Phone: ${form.phone}`,
        form.email ? `Email: ${form.email}` : '',
        form.budget ? `Monthly Budget: ${settings.currencySymbol || '₹'}${form.budget}` : '',
        `Tenant Type: ${form.tenantType}`,
        form.moveInDate ? `Move-in Date: ${form.moveInDate}` : '',
        form.message ? `Requirements: ${form.message}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      setWaUrl(`https://wa.me/${waDigits}?text=${encodeURIComponent(summary)}`);
      onNotify(`Requirement submitted! Ref: ${enquiry.ref}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel modal-panel-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="display-font" style={{ fontSize: 22 }}>Raise a General Enquiry</h2>
            <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
              Share your budget, preferred area & move-in date.
            </p>
          </div>
          <button className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {refCode ? (
            <div className="success-box">
              <CheckCircle2 size={36} color="var(--accent)" style={{ margin: '0 auto' }} />
              <h4>We got your requirement!</h4>
              <span className="ref-pill">Ref: {refCode}</span>
              <p>Our team at {settings.brandName} will respond shortly. Send this directly on WhatsApp for an instant reply.</p>
              <div style={{ display: 'grid', gap: 8 }}>
                {waUrl && (
                  <a className="btn btn-warm btn-sm btn-full" href={waUrl} target="_blank" rel="noreferrer">
                    <MessageCircle size={15} /> Send Enquiry on WhatsApp
                  </a>
                )}
                {settings.phone && (
                  <a className="btn btn-secondary btn-sm btn-full" href={`tel:${settings.phone.replace(/\s+/g, '')}`}>
                    <Phone size={14} /> Call {settings.phone}
                  </a>
                )}
                <button className="btn btn-ghost btn-sm" onClick={onClose}>Done</button>
              </div>
            </div>
          ) : (
            <form className="form-grid" onSubmit={handleSubmit}>
              {error && <div className="alert-error">{error}</div>}
              <div className="field">
                <label>Full Name *</label>
                <input
                  className="input"
                  required
                  placeholder="Your name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Phone Number *</label>
                  <input
                    className="input"
                    required
                    placeholder="+91 98..."
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Email</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@email.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row-3">
                <div className="field">
                  <label>Monthly Budget</label>
                  <input
                    className="input"
                    placeholder="e.g. 25000"
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Who’s Moving</label>
                  <select
                    className="select"
                    value={form.tenantType}
                    onChange={(e) => setForm({ ...form, tenantType: e.target.value })}
                  >
                    <option>Working Professionals</option>
                    <option>Family</option>
                    <option>Students</option>
                    <option>Couple</option>
                  </select>
                </div>
                <div className="field">
                  <label>Move-In Date</label>
                  <input
                    className="input"
                    type="date"
                    value={form.moveInDate}
                    onChange={(e) => setForm({ ...form, moveInDate: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label>Preferred area & requirements</label>
                <textarea
                  className="textarea"
                  placeholder="Tell us if you need a 2 BHK, studio, private room, parking, near metro..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </div>
              <button className="btn btn-primary btn-full" type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Request Callback'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function SavedDrawer({ properties, currencySymbol, onClose, onRemove, onView, onEnquire }) {
  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="display-font" style={{ fontSize: 22 }}>Saved Shortlist ({properties.length})</h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
              Compare your favorite flats and rooms side by side.
            </p>
          </div>
          <button className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close shortlist">
            <X size={18} />
          </button>
        </div>
        <div className="drawer-body">
          {properties.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <h3>No saved properties yet</h3>
              <p>Tap the heart icon on any listing to save it here for quick comparison.</p>
              <button className="btn btn-primary btn-sm" onClick={onClose}>Browse Listings</button>
            </div>
          ) : (
            properties.map((prop) => (
              <div key={prop.id} className="saved-item">
                <img src={assetUrl(prop.images?.[0] || '/images/flat-2bhk.jpg')} alt={prop.title} />
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 14.5 }}>{prop.title}</strong>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      onClick={() => onRemove(prop.id)}
                      title="Remove"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 4, margin: '3px 0' }}>
                    <MapPin size={12} /> {prop.areaName}, {prop.city}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, margin: '5px 0 10px' }}>
                    {formatMoney(prop.rent, currencySymbol)}/mo · <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-muted)' }}>{prop.configuration}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => onView(prop)}>Details</button>
                    <button className="btn btn-primary btn-sm" onClick={() => onEnquire(prop)}>Enquire</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
