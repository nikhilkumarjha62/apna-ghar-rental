import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  CheckCircle2,
  Calendar,
  MessageSquare,
  Phone,
  Share2,
  Heart,
  ChevronLeft,
  ChevronRight,
  Navigation,
  Shield,
  MessageCircle,
} from 'lucide-react';
import { apiRequest, formatMoney, formatDate, assetUrl, IS_STATIC_MODE } from '../api.js';

const TIME_SLOTS = ['10:00 AM', '12:00 PM', '3:00 PM', '5:00 PM', '7:00 PM'];

export default function PropertyDetailModal({
  property,
  settings,
  initialTab = 'enquiry',
  isSaved,
  onToggleSave,
  onClose,
  onNotify,
}) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [tab, setTab] = useState(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRef, setSubmittedRef] = useState(null);

  // Enquiry form
  const [enqForm, setEnqForm] = useState({
    name: '',
    phone: '',
    email: '',
    tenantType: 'Working Professionals',
    moveInDate: property.availableFrom || '',
    message: `Hi, I am interested in "${property.title}" (${property.code}). Please share availability and next steps.`,
  });

  // Visit form
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [visitForm, setVisitForm] = useState({
    name: '',
    phone: '',
    email: '',
    visitType: 'In-Person',
    date: tomorrow,
    timeSlot: '12:00 PM',
    notes: '',
  });

  useEffect(() => {
    setActivePhoto(0);
    setTab(initialTab);
    setSubmittedRef(null);
    setError('');
  }, [property.id, initialTab]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const photos = property.images?.length ? property.images : ['/images/flat-2bhk.jpg'];
  const sym = settings.currencySymbol || '₹';
  const upfrontTotal =
    Number(property.rent || 0) +
    Number(property.deposit || 0) +
    Number(property.maintenance || 0) +
    Number(property.brokerage || 0);

  async function handleEnquirySubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { enquiry } = await apiRequest('/api/enquiries', {
        method: 'POST',
        body: {
          propertyId: property.id,
          ...enqForm,
        },
      });
      setSubmittedRef({
        type: 'enquiry',
        ref: enquiry.ref,
        waText: [
          `Hello ${settings.brandName || 'Apna Ghar'}! New Enquiry (${enquiry.ref})`,
          `Property: ${property.title} (${property.code})`,
          `Rent: ${formatMoney(property.rent, sym)}/mo`,
          `Name: ${enqForm.name}`,
          `Phone: ${enqForm.phone}`,
          enqForm.email ? `Email: ${enqForm.email}` : '',
          `Tenant Type: ${enqForm.tenantType}`,
          enqForm.moveInDate ? `Move-in: ${enqForm.moveInDate}` : '',
          `Message: ${enqForm.message}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
      onNotify(`Enquiry raised! Ref: ${enquiry.ref}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVisitSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { visit } = await apiRequest('/api/visits', {
        method: 'POST',
        body: {
          propertyId: property.id,
          ...visitForm,
        },
      });
      setSubmittedRef({
        type: 'visit',
        ref: visit.ref,
        date: visit.date,
        timeSlot: visit.timeSlot,
        waText: [
          `Hello ${settings.brandName || 'Apna Ghar'}! Visit Request (${visit.ref})`,
          `Property: ${property.title} (${property.code})`,
          `Mode: ${visitForm.visitType}`,
          `Date & Time: ${formatDate(visit.date)} at ${visit.timeSlot}`,
          `Name: ${visitForm.name}`,
          `Phone: ${visitForm.phone}`,
          visitForm.notes ? `Notes: ${visitForm.notes}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });
      onNotify(`Visit scheduled! Ref: ${visit.ref}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleShare() {
    const shareUrl = IS_STATIC_MODE
      ? `${window.location.origin}${window.location.pathname}#/property/${property.id}`
      : `${window.location.origin}/property/${property.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => onNotify('Property link copied to clipboard!'));
    } else {
      onNotify(shareUrl);
    }
  }

  const waDigits = (settings.whatsapp || '918877799596').replace(/\D/g, '');
  const buildWaUrl = (text) => (waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}` : null);
  const whatsappUrl = buildWaUrl(
    `Hi ${settings.brandName || 'Apna Ghar'}! I'm interested in ${property.title} (${property.code}) listed at ${formatMoney(property.rent, sym)}/mo.`
  );

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={property.title}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {property.type} · {property.configuration} · {property.code}
            </div>
            <h2 className="display-font" style={{ fontSize: 22, marginTop: 2 }}>{property.title}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="btn btn-secondary btn-icon"
              onClick={() => onToggleSave(property.id)}
              title={isSaved ? 'Remove from saved' : 'Save property'}
            >
              <Heart size={16} fill={isSaved ? '#c93b4b' : 'none'} color={isSaved ? '#c93b4b' : 'currentColor'} />
            </button>
            <button className="btn btn-secondary btn-icon" onClick={handleShare} title="Copy link">
              <Share2 size={16} />
            </button>
            <button className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close modal">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div className="detail-layout">
            {/* Left column */}
            <div>
              <div className="gallery-main">
                <img src={assetUrl(photos[activePhoto] || photos[0])} alt={`${property.title} photo ${activePhoto + 1}`} />
                {photos.length > 1 && (
                  <>
                    <button
                      className="btn btn-secondary btn-icon"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.9)' }}
                      onClick={() => setActivePhoto((p) => (p - 1 + photos.length) % photos.length)}
                      aria-label="Previous photo"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      className="btn btn-secondary btn-icon"
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.9)' }}
                      onClick={() => setActivePhoto((p) => (p + 1) % photos.length)}
                      aria-label="Next photo"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}
              </div>

              {photos.length > 1 && (
                <div className="gallery-thumbs" style={{ marginBottom: 20 }}>
                  {photos.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      className={`gallery-thumb ${idx === activePhoto ? 'active' : ''}`}
                      onClick={() => setActivePhoto(idx)}
                    >
                      <img src={assetUrl(url)} alt={`Thumbnail ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--ink-muted)', fontSize: 14.5 }}>
                  <MapPin size={16} color="var(--accent)" />
                  <span>{property.address ? `${property.address}, ${property.city}` : `${property.areaName}, ${property.city}`}</span>
                </div>
                <span className={`badge badge-${property.status.toLowerCase()}`}>{property.status}</span>
              </div>

              <div className="detail-card">
                <h3>About this home</h3>
                <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14.5, lineHeight: 1.65 }}>
                  {property.description || 'Well-maintained rental home ready for occupancy.'}
                </p>
              </div>

              <div className="detail-card">
                <h3>Property Highlights</h3>
                <div className="spec-grid">
                  <div className="spec-item">
                    <div className="spec-label">Configuration</div>
                    <div className="spec-value">{property.configuration}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Carpet Area</div>
                    <div className="spec-value">{property.sqft ? `${property.sqft} sq.ft` : 'Standard'}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Furnishing</div>
                    <div className="spec-value">{property.furnishing}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Floor</div>
                    <div className="spec-value">{property.floor || 'Ground / Mid'}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Facing</div>
                    <div className="spec-value">{property.facing || '—'}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Available From</div>
                    <div className="spec-value">{formatDate(property.availableFrom)}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Bathrooms</div>
                    <div className="spec-value">{property.bathrooms || 1}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Parking</div>
                    <div className="spec-value">{property.parking || 'Street / None'}</div>
                  </div>
                  <div className="spec-item">
                    <div className="spec-label">Preferred</div>
                    <div className="spec-value">{property.preferredTenants || 'All'}</div>
                  </div>
                </div>
              </div>

              {property.amenities?.length > 0 && (
                <div className="detail-card">
                  <h3>Amenities & Facilities</h3>
                  <div className="amenity-grid">
                    {property.amenities.map((amenity) => (
                      <div key={amenity} className="amenity-item">
                        <CheckCircle2 size={16} color="var(--accent)" />
                        <span>{amenity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {property.landmarks?.length > 0 && (
                <div className="detail-card">
                  <h3>Nearby Landmarks</h3>
                  <div className="landmark-list">
                    {property.landmarks.map((lm, i) => (
                      <div key={`${lm.name}-${i}`} className="landmark-row">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Navigation size={14} color="var(--accent)" /> {lm.name}
                        </span>
                        <strong>{lm.distance}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="detail-card">
                <h3>Move-In Cost Estimator</h3>
                <div className="estimator-row">
                  <span>Monthly Rent (1st month)</span>
                  <strong>{formatMoney(property.rent, sym)}</strong>
                </div>
                <div className="estimator-row">
                  <span>Refundable Security Deposit</span>
                  <strong>{formatMoney(property.deposit, sym)}</strong>
                </div>
                <div className="estimator-row">
                  <span>Monthly Maintenance</span>
                  <strong>{property.maintenance > 0 ? formatMoney(property.maintenance, sym) : 'Included'}</strong>
                </div>
                <div className="estimator-row">
                  <span>Brokerage Fee</span>
                  <strong style={{ color: 'var(--accent)' }}>
                    {property.brokerage > 0 ? formatMoney(property.brokerage, sym) : 'Zero Brokerage'}
                  </strong>
                </div>
                <div className="estimator-row estimator-total">
                  <span>Estimated Upfront Move-In</span>
                  <span>{formatMoney(upfrontTotal, sym)}</span>
                </div>
              </div>

              {property.houseRules && (
                <div className="detail-card" style={{ marginBottom: 0 }}>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Shield size={16} color="var(--accent)" /> House Rules & Lease Terms
                  </h3>
                  <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14 }}>{property.houseRules}</p>
                </div>
              )}
            </div>

            {/* Right column — Sticky Enquiry & Visit box */}
            <aside className="inquiry-box">
              <div style={{ padding: '18px 20px 14px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 28, fontWeight: 700 }}>
                  {formatMoney(property.rent, sym)}
                  <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink-muted)' }}> / month</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                  Deposit {formatMoney(property.deposit, sym)} ·{' '}
                  {property.maintenance > 0 ? `Maint. ${formatMoney(property.maintenance, sym)}` : 'Maintenance included'}
                </div>
              </div>

              <div className="inquiry-tabs">
                <button
                  className={`inquiry-tab ${tab === 'enquiry' ? 'active' : ''}`}
                  onClick={() => {
                    setTab('enquiry');
                    setSubmittedRef(null);
                    setError('');
                  }}
                >
                  <MessageSquare size={15} /> Raise Enquiry
                </button>
                <button
                  className={`inquiry-tab ${tab === 'visit' ? 'active' : ''}`}
                  onClick={() => {
                    setTab('visit');
                    setSubmittedRef(null);
                    setError('');
                  }}
                >
                  <Calendar size={15} /> Book Visit
                </button>
              </div>

              <div className="inquiry-body">
                {submittedRef ? (
                  <div className="success-box">
                    <CheckCircle2 size={34} color="var(--accent)" style={{ margin: '0 auto' }} />
                    <h4>
                      {submittedRef.type === 'visit' ? 'Visit Request Received!' : 'Enquiry Submitted!'}
                    </h4>
                    <span className="ref-pill">Ref: {submittedRef.ref}</span>
                    <p>
                      {submittedRef.type === 'visit'
                        ? `We have noted your visit preference for ${formatDate(submittedRef.date)} at ${submittedRef.timeSlot}. Send it directly on WhatsApp for instant confirmation.`
                        : 'Thank you for reaching out. Tap below to send your enquiry straight to our WhatsApp for a faster reply.'}
                    </p>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {submittedRef.waText && buildWaUrl(submittedRef.waText) && (
                        <a
                          className="btn btn-warm btn-sm btn-full"
                          href={buildWaUrl(submittedRef.waText)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={15} /> Send on WhatsApp
                        </a>
                      )}
                      <button className="btn btn-secondary btn-sm btn-full" onClick={() => setSubmittedRef(null)}>
                        Send another request
                      </button>
                    </div>
                  </div>
                ) : tab === 'enquiry' ? (
                  <form className="form-grid" onSubmit={handleEnquirySubmit}>
                    {error && <div className="alert-error">{error}</div>}
                    <div className="field">
                      <label>Full Name *</label>
                      <input
                        className="input"
                        required
                        placeholder="e.g. Rahul Verma"
                        value={enqForm.name}
                        onChange={(e) => setEnqForm({ ...enqForm, name: e.target.value })}
                      />
                    </div>
                    <div className="form-row-2">
                      <div className="field">
                        <label>Phone *</label>
                        <input
                          className="input"
                          required
                          placeholder="+91 98..."
                          value={enqForm.phone}
                          onChange={(e) => setEnqForm({ ...enqForm, phone: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>Email</label>
                        <input
                          className="input"
                          type="email"
                          placeholder="you@email.com"
                          value={enqForm.email}
                          onChange={(e) => setEnqForm({ ...enqForm, email: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-row-2">
                      <div className="field">
                        <label>Tenant Type</label>
                        <select
                          className="select"
                          value={enqForm.tenantType}
                          onChange={(e) => setEnqForm({ ...enqForm, tenantType: e.target.value })}
                        >
                          <option>Working Professionals</option>
                          <option>Family</option>
                          <option>Students</option>
                          <option>Couple</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Move-in Date</label>
                        <input
                          className="input"
                          type="date"
                          value={enqForm.moveInDate}
                          onChange={(e) => setEnqForm({ ...enqForm, moveInDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Message / Questions</label>
                      <textarea
                        className="textarea"
                        value={enqForm.message}
                        onChange={(e) => setEnqForm({ ...enqForm, message: e.target.value })}
                      />
                    </div>
                    <button className="btn btn-primary btn-full" type="submit" disabled={submitting}>
                      {submitting ? 'Submitting...' : 'Submit Enquiry'}
                    </button>
                  </form>
                ) : (
                  <form className="form-grid" onSubmit={handleVisitSubmit}>
                    {error && <div className="alert-error">{error}</div>}
                    <div className="field">
                      <label>Visit Mode</label>
                      <div className="form-row-2">
                        {['In-Person', 'Video Tour'].map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            className={`btn btn-sm ${visitForm.visitType === mode ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setVisitForm({ ...visitForm, visitType: mode })}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="field">
                      <label>Preferred Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        min={new Date().toISOString().slice(0, 10)}
                        value={visitForm.date}
                        onChange={(e) => setVisitForm({ ...visitForm, date: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Time Slot *</label>
                      <div className="slot-pills">
                        {TIME_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            className={`slot-pill ${visitForm.timeSlot === slot ? 'active' : ''}`}
                            onClick={() => setVisitForm({ ...visitForm, timeSlot: slot })}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="field">
                      <label>Your Name *</label>
                      <input
                        className="input"
                        required
                        placeholder="Full name"
                        value={visitForm.name}
                        onChange={(e) => setVisitForm({ ...visitForm, name: e.target.value })}
                      />
                    </div>
                    <div className="form-row-2">
                      <div className="field">
                        <label>Phone *</label>
                        <input
                          className="input"
                          required
                          placeholder="+91 98..."
                          value={visitForm.phone}
                          onChange={(e) => setVisitForm({ ...visitForm, phone: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>Email</label>
                        <input
                          className="input"
                          type="email"
                          placeholder="you@email.com"
                          value={visitForm.email}
                          onChange={(e) => setVisitForm({ ...visitForm, email: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Notes (optional)</label>
                      <input
                        className="input"
                        placeholder="Any preference or question"
                        value={visitForm.notes}
                        onChange={(e) => setVisitForm({ ...visitForm, notes: e.target.value })}
                      />
                    </div>
                    <button className="btn btn-primary btn-full" type="submit" disabled={submitting}>
                      {submitting ? 'Scheduling...' : 'Request Free Visit'}
                    </button>
                  </form>
                )}

                <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: whatsappUrl ? '1fr 1fr' : '1fr', gap: 8 }}>
                  {settings.phone && (
                    <a className="btn btn-secondary btn-sm" href={`tel:${settings.phone.replace(/\s+/g, '')}`}>
                      <Phone size={14} /> Call Owner
                    </a>
                  )}
                  {whatsappUrl && (
                    <a className="btn btn-warm btn-sm" href={whatsappUrl} target="_blank" rel="noreferrer">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
