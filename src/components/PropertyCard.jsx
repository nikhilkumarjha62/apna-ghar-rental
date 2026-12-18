import React from 'react';
import { MapPin, Heart, BedDouble, Maximize2, Sofa, Camera, Sparkles } from 'lucide-react';
import { formatMoney, assetUrl } from '../api.js';

function statusBadgeClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'available') return 'badge-available';
  if (s === 'reserved') return 'badge-reserved';
  if (s === 'rented') return 'badge-rented';
  return 'badge-draft';
}

export default function PropertyCard({
  property,
  currencySymbol,
  isSaved,
  onToggleSave,
  onView,
  onEnquire,
}) {
  const cover = property.images?.[0] || '/images/flat-2bhk.jpg';
  const photoCount = property.images?.length || 1;

  return (
    <article className="property-card">
      <div className="card-media" onClick={() => onView(property)}>
        <img src={assetUrl(cover)} alt={property.title} loading="lazy" />
        <div className="card-badges">
          <span className={`badge ${statusBadgeClass(property.status)}`}>{property.status}</span>
          {property.featured && (
            <span className="badge badge-featured">
              <Sparkles size={11} /> Featured
            </span>
          )}
        </div>
        <button
          className={`card-save ${isSaved ? 'saved' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(property.id);
          }}
          aria-label={isSaved ? 'Remove from saved' : 'Save property'}
        >
          <Heart size={16} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
        {photoCount > 1 && (
          <span className="card-photo-count">
            <Camera size={12} /> {photoCount}
          </span>
        )}
      </div>

      <div className="card-body">
        <div className="card-top-meta">
          <span className="card-type">
            {property.type} · {property.configuration}
          </span>
          <span className="card-code">{property.code}</span>
        </div>

        <h3 className="card-title" onClick={() => onView(property)}>
          {property.title}
        </h3>

        <div className="card-location">
          <MapPin size={14} />
          <span>
            {property.areaName}, {property.city}
          </span>
        </div>

        <div className="card-price-row">
          <div className="card-price">
            {formatMoney(property.rent, currencySymbol)}
            <span> / mo</span>
          </div>
          <div className="card-deposit">
            Deposit {formatMoney(property.deposit, currencySymbol)}
          </div>
        </div>

        <div className="card-specs">
          <span className="card-spec">
            <BedDouble size={14} /> {property.configuration}
          </span>
          {property.sqft > 0 && (
            <span className="card-spec">
              <Maximize2 size={13} /> {property.sqft} sq.ft
            </span>
          )}
          <span className="card-spec">
            <Sofa size={14} /> {property.furnishing.replace('Fully ', '')}
          </span>
        </div>

        <div className="card-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => onView(property)}>
            View Details
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onEnquire(property)}>
            {property.status === 'Rented' ? 'Join Waitlist' : 'Enquire'}
          </button>
        </div>
      </div>
    </article>
  );
}
