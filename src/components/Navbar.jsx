import React from 'react';
import { Home, Heart, ShieldCheck, PhoneCall } from 'lucide-react';

export default function Navbar({
  settings,
  activeNav,
  onNavigate,
  onFilterSelect,
  savedCount,
  onOpenSaved,
  onOpenGeneralEnquiry,
}) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button className="brand" onClick={() => onNavigate('/')} aria-label="Home">
          <span className="brand-mark">
            <Home size={20} strokeWidth={2.2} />
          </span>
          <span className="brand-name">{settings.brandName || 'Apna Ghar'}</span>
        </button>

        <nav className="nav-links" aria-label="Primary">
          <button
            className={`nav-link ${activeNav === 'All' ? 'active' : ''}`}
            onClick={() => onFilterSelect('All')}
          >
            All Listings
          </button>
          <button
            className={`nav-link ${activeNav === 'Flat' ? 'active' : ''}`}
            onClick={() => onFilterSelect('Flat')}
          >
            Flats
          </button>
          <button
            className={`nav-link ${activeNav === 'Studio' ? 'active' : ''}`}
            onClick={() => onFilterSelect('Studio')}
          >
            Studios
          </button>
          <button
            className={`nav-link ${activeNav === 'Private Room' ? 'active' : ''}`}
            onClick={() => onFilterSelect('Private Room')}
          >
            Private Rooms
          </button>
          <button
            className={`nav-link ${activeNav === 'Shared Room / PG' ? 'active' : ''}`}
            onClick={() => onFilterSelect('Shared Room / PG')}
          >
            Shared / PG
          </button>
        </nav>

        <div className="nav-actions">
          <button className="btn btn-secondary btn-sm" onClick={onOpenSaved} aria-label="Saved properties">
            <Heart size={15} fill={savedCount > 0 ? '#c93b4b' : 'none'} color={savedCount > 0 ? '#c93b4b' : 'currentColor'} />
            <span>Saved</span>
            {savedCount > 0 && <span className="count-pill">{savedCount}</span>}
          </button>
          <button className="btn btn-primary btn-sm" onClick={onOpenGeneralEnquiry}>
            <PhoneCall size={14} />
            <span>Enquire</span>
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('/admin')} title="Open Admin Portal">
            <ShieldCheck size={15} />
            <span>Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
}
