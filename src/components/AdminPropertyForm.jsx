import React, { useState } from 'react';
import { X, Upload, Plus, Trash2, Star, Link2 } from 'lucide-react';
import { apiRequest, assetUrl } from '../api.js';

const EMPTY_FORM = {
  title: '',
  type: 'Flat',
  configuration: '2 BHK',
  areaName: '',
  city: 'Bengaluru',
  address: '',
  rent: '',
  deposit: '',
  maintenance: 0,
  brokerage: 0,
  sqft: '',
  bedrooms: 2,
  bathrooms: 2,
  floor: '',
  facing: 'East',
  furnishing: 'Fully Furnished',
  parking: 'Bike Parking',
  preferredTenants: 'Family / Working Professionals',
  availableFrom: new Date().toISOString().slice(0, 10),
  status: 'Available',
  featured: false,
  images: ['/images/flat-2bhk.jpg'],
  amenities: ['High-Speed Wi-Fi', 'Power Backup', 'Attached Bathroom', 'Wardrobe'],
  landmarks: [{ name: '', distance: '' }],
  description: '',
  houseRules: '',
};

export default function AdminPropertyForm({
  property,
  amenityOptions,
  presetGallery,
  onSave,
  onClose,
  onNotify,
}) {
  const isEditing = Boolean(property?.id);
  const [form, setForm] = useState(() =>
    property
      ? {
          ...EMPTY_FORM,
          ...property,
          landmarks: property.landmarks?.length ? property.landmarks : [{ name: '', distance: '' }],
        }
      : { ...EMPTY_FORM }
  );
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleAmenity(item) {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  }

  function addImageUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!(trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/'))) {
      setError('Image URL must start with http://, https://, or /');
      return;
    }
    setError('');
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setUrlInput('');
  }

  function setCoverImage(idx) {
    setForm((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(idx, 1);
      return { ...prev, images: [picked, ...next] };
    });
  }

  function removeImage(idx) {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  }

  async function handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Failed to read file.'));
          reader.readAsDataURL(file);
        });
        const res = await apiRequest('/api/admin/upload', {
          method: 'POST',
          auth: true,
          body: { dataUrl },
        });
        uploadedUrls.push(res.url);
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }));
      onNotify(`Uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''}!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function updateLandmark(idx, field, val) {
    setForm((prev) => {
      const next = [...prev.landmarks];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, landmarks: next };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        rent: Number(form.rent),
        deposit: Number(form.deposit) || 0,
        maintenance: Number(form.maintenance) || 0,
        brokerage: Number(form.brokerage) || 0,
        sqft: Number(form.sqft) || 0,
        bedrooms: Number(form.bedrooms) || 0,
        bathrooms: Number(form.bathrooms) || 1,
        landmarks: form.landmarks.filter((l) => l.name.trim()),
      };
      const endpoint = isEditing ? `/api/admin/properties/${property.id}` : '/api/admin/properties';
      const method = isEditing ? 'PUT' : 'POST';
      const res = await apiRequest(endpoint, { method, auth: true, body: payload });
      onSave(res.property, isEditing);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel modal-panel-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="display-font" style={{ fontSize: 22 }}>
              {isEditing ? `Edit Property (${property.code})` : 'Add New Property'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
              Fill out the listing details, pricing, photos, and amenities.
            </p>
          </div>
          <button className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form className="modal-body form-grid" style={{ gap: 18 }} onSubmit={handleSubmit}>
          {error && <div className="alert-error">{error}</div>}

          <div className="field">
            <label>Listing Title *</label>
            <input
              className="input"
              required
              placeholder="e.g. Sunlit Corner 2 BHK with Green Balcony"
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
            />
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Property Type *</label>
              <select className="select" value={form.type} onChange={(e) => update('type', e.target.value)}>
                <option>Flat</option>
                <option>Studio</option>
                <option>Private Room</option>
                <option>Shared Room / PG</option>
              </select>
            </div>
            <div className="field">
              <label>Configuration *</label>
              <input
                className="input"
                placeholder="e.g. 2 BHK, Single, Twin Sharing"
                value={form.configuration}
                onChange={(e) => update('configuration', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Status</label>
              <select className="select" value={form.status} onChange={(e) => update('status', e.target.value)}>
                <option>Available</option>
                <option>Reserved</option>
                <option>Rented</option>
                <option>Draft</option>
              </select>
            </div>
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Neighborhood / Area *</label>
              <input
                className="input"
                required
                placeholder="e.g. Indiranagar"
                value={form.areaName}
                onChange={(e) => update('areaName', e.target.value)}
              />
            </div>
            <div className="field">
              <label>City *</label>
              <input
                className="input"
                required
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Available From</label>
              <input
                className="input"
                type="date"
                value={form.availableFrom}
                onChange={(e) => update('availableFrom', e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label>Full Street Address</label>
            <input
              className="input"
              placeholder="Street, block, landmark"
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
            />
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Monthly Rent *</label>
              <input
                className="input"
                type="number"
                min="1"
                required
                value={form.rent}
                onChange={(e) => update('rent', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Security Deposit</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.deposit}
                onChange={(e) => update('deposit', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Maintenance / mo</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.maintenance}
                onChange={(e) => update('maintenance', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Brokerage (0 = Zero)</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.brokerage}
                onChange={(e) => update('brokerage', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Area (sq. ft.)</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.sqft}
                onChange={(e) => update('sqft', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Furnishing</label>
              <select className="select" value={form.furnishing} onChange={(e) => update('furnishing', e.target.value)}>
                <option>Fully Furnished</option>
                <option>Semi-Furnished</option>
                <option>Unfurnished</option>
              </select>
            </div>
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Bedrooms</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.bedrooms}
                onChange={(e) => update('bedrooms', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Bathrooms</label>
              <input
                className="input"
                type="number"
                min="1"
                value={form.bathrooms}
                onChange={(e) => update('bathrooms', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Floor</label>
              <input
                className="input"
                placeholder="e.g. 3rd of 5"
                value={form.floor}
                onChange={(e) => update('floor', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-3">
            <div className="field">
              <label>Facing</label>
              <input
                className="input"
                placeholder="East / North-East"
                value={form.facing}
                onChange={(e) => update('facing', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Parking</label>
              <input
                className="input"
                placeholder="1 Covered Car"
                value={form.parking}
                onChange={(e) => update('parking', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Preferred Tenants</label>
              <input
                className="input"
                placeholder="Family / Professionals"
                value={form.preferredTenants}
                onChange={(e) => update('preferredTenants', e.target.value)}
              />
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => update('featured', e.target.checked)}
              style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
            />
            <Star size={15} color="var(--warm)" /> Mark as Featured Listing (shown first on homepage)
          </label>

          {/* Photos manager */}
          <div className="field">
            <label>Photos (First image is the cover photo)</label>
            <div className="photo-manager-grid" style={{ marginBottom: 10 }}>
              {form.images.map((url, idx) => (
                <div key={`${url}-${idx}`} className={`photo-tile ${idx === 0 ? 'cover' : ''}`}>
                  <img src={assetUrl(url)} alt={`Photo ${idx + 1}`} />
                  <div className="photo-tile-actions">
                    {idx === 0 ? (
                      <span className="photo-tile-btn" style={{ background: 'var(--accent)' }}>Cover</span>
                    ) : (
                      <button type="button" className="photo-tile-btn" onClick={() => setCoverImage(idx)}>
                        Set Cover
                      </button>
                    )}
                    <button
                      type="button"
                      className="photo-tile-btn"
                      style={{ background: 'rgba(180,60,50,0.9)' }}
                      onClick={() => removeImage(idx)}
                      title="Remove"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload from Computer'}
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={handleFileUpload} />
              </label>
              <div style={{ display: 'flex', gap: 6, flex: 1, minWidth: 220 }}>
                <input
                  className="input"
                  style={{ padding: '7px 12px' }}
                  placeholder="Or paste image URL (https://...)"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={addImageUrl}>
                  <Link2 size={14} /> Add
                </button>
              </div>
            </div>

            {presetGallery?.length > 0 && (
              <div>
                <div style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 6 }}>Quick-add from built-in gallery:</div>
                <div className="preset-strip">
                  {presetGallery.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      className="preset-btn"
                      onClick={() => update('images', [...form.images, p.url])}
                    >
                      <img src={assetUrl(p.url)} alt={p.label} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Amenities */}
          <div className="field">
            <label>Amenities</label>
            <div className="amenity-picker">
              {amenityOptions.map((item) => {
                const checked = form.amenities.includes(item);
                return (
                  <label key={item} className={`amenity-check ${checked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAmenity(item)}
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Landmarks */}
          <div className="field">
            <label>Nearby Landmarks</label>
            <div style={{ display: 'grid', gap: 8 }}>
              {form.landmarks.map((lm, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr auto', gap: 8 }}>
                  <input
                    className="input"
                    placeholder="e.g. Metro Station"
                    value={lm.name}
                    onChange={(e) => updateLandmark(idx, 'name', e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="e.g. 0.6 km"
                    value={lm.distance}
                    onChange={(e) => updateLandmark(idx, 'distance', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() =>
                      update('landmarks', form.landmarks.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => update('landmarks', [...form.landmarks, { name: '', distance: '' }])}
                >
                  <Plus size={14} /> Add Landmark
                </button>
              </div>
            </div>
          </div>

          <div className="field">
            <label>Description</label>
            <textarea
              className="textarea"
              placeholder="Highlight natural light, vibe, kitchen appliances, neighborhood perks..."
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>

          <div className="field">
            <label>House Rules & Lease Terms</label>
            <textarea
              className="textarea"
              style={{ minHeight: 68 }}
              placeholder="e.g. 11-month agreement, pets welcome, quiet hours after 10:30 PM"
              value={form.houseRules}
              onChange={(e) => update('houseRules', e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Property'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
