import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  MapPin,
  Phone,
  Mail,
  Clock,
  SlidersHorizontal,
  ArrowRight,
  Sparkles,
  Home,
} from 'lucide-react';
import { apiRequest, getAdminToken, setAdminToken, formatMoney, assetUrl, IS_STATIC_MODE } from './api.js';
import Navbar from './components/Navbar.jsx';
import PropertyCard from './components/PropertyCard.jsx';
import PropertyDetailModal from './components/PropertyDetailModal.jsx';
import { GeneralEnquiryModal, SavedDrawer } from './components/GeneralEnquiryModal.jsx';
import AdminLogin from './components/AdminLogin.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';

const SAVED_KEY = 'nestkey_saved_ids';

const DEFAULT_SETTINGS = {
  brandName: 'Apna Ghar',
  tagline: 'Thoughtfully verified flats, studios & rooms without the guesswork.',
  heroTitle: 'Find a flat or room that feels like home from day one.',
  heroSubtitle:
    'Browse directly listed, move-in ready apartments, private rooms, and co-living spaces. Schedule a free visit or raise an enquiry in under a minute.',
  currencySymbol: '₹',
  phone: '+91 88777 99596',
  whatsapp: '918877799596',
  email: 'hello@apnaghar.in',
  officeAddress: '100 Feet Road, Indiranagar, Bengaluru 560038',
  officeHours: 'Mon – Sun, 9:00 AM – 8:00 PM',
};

const QUICK_CHIPS = [
  'All',
  '1 BHK',
  '2 BHK',
  '3 BHK',
  'Studio',
  'Private Room',
  'Shared Room / PG',
];

function getInitialRoute() {
  if (IS_STATIC_MODE) {
    const h = window.location.hash.replace(/^#/, '');
    return h || '/';
  }
  return window.location.pathname || '/';
}

export default function App() {
  const [route, setRoute] = useState(getInitialRoute);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [presetGallery, setPresetGallery] = useState([]);

  const [allProperties, setAllProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [maxBudget, setMaxBudget] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState('featured');

  // Saved shortlist
  const [savedIds, setSavedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  // Modals
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [detailInitialTab, setDetailInitialTab] = useState('enquiry');
  const [showGeneralEnquiry, setShowGeneralEnquiry] = useState(false);

  // Admin auth
  const [admin, setAdmin] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const navigate = useCallback((path) => {
    if (IS_STATIC_MODE) {
      window.location.hash = path === '/' ? '' : path;
    } else if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (IS_STATIC_MODE) {
      const onHash = () => setRoute(window.location.hash.replace(/^#/, '') || '/');
      window.addEventListener('hashchange', onHash);
      return () => window.removeEventListener('hashchange', onHash);
    }
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadMetaAndListings = useCallback(async () => {
    try {
      const [meta, propsData] = await Promise.all([
        apiRequest('/api/meta'),
        apiRequest('/api/properties'),
      ]);
      if (meta.settings) setSettings(meta.settings);
      setAmenityOptions(meta.amenityOptions || []);
      setPresetGallery(meta.presetGallery || []);
      setAllProperties(propsData.properties || []);
    } catch (err) {
      notify('Unable to load listings from server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadMetaAndListings();
  }, [loadMetaAndListings]);

  // Verify admin token if navigating to /admin
  useEffect(() => {
    if (!route.startsWith('/admin')) return;
    const token = getAdminToken();
    if (!token) {
      setAdmin(null);
      setAuthChecked(true);
      return;
    }
    apiRequest('/api/admin/me', { auth: true })
      .then((res) => setAdmin(res.admin))
      .catch(() => {
        setAdminToken('');
        setAdmin(null);
      })
      .finally(() => setAuthChecked(true));
  }, [route]);

  // Handle /property/:id deep link
  useEffect(() => {
    const match = route.match(/^\/property\/([^/]+)$/);
    if (match && allProperties.length) {
      const found = allProperties.find((p) => p.id === match[1]);
      if (found) {
        setSelectedProperty(found);
        setDetailInitialTab('enquiry');
      }
    }
  }, [route, allProperties]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  function toggleSave(id) {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      notify(exists ? 'Removed from shortlist' : 'Saved to your shortlist');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }

  function handleNavFilter(type) {
    setActiveType(type);
    if (route !== '/') navigate('/');
    setTimeout(() => {
      document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setAppliedQuery(searchText.trim());
    document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
  }

  function resetFilters() {
    setSearchText('');
    setAppliedQuery('');
    setActiveType('All');
    setMaxBudget('');
    setOnlyAvailable(false);
    setSortBy('featured');
  }

  const filteredProperties = useMemo(() => {
    let list = [...allProperties];

    if (appliedQuery) {
      const q = appliedQuery.toLowerCase();
      list = list.filter((p) =>
        [p.title, p.areaName, p.city, p.address, p.type, p.configuration, p.code]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    if (activeType !== 'All') {
      if (activeType === '1 BHK' || activeType === '2 BHK' || activeType === '3 BHK') {
        list = list.filter((p) => p.configuration.toLowerCase().includes(activeType.toLowerCase()));
      } else {
        list = list.filter((p) => p.type === activeType);
      }
    }

    if (maxBudget) {
      list = list.filter((p) => p.rent <= Number(maxBudget));
    }

    if (onlyAvailable) {
      list = list.filter((p) => p.status === 'Available');
    }

    switch (sortBy) {
      case 'price_asc':
        list.sort((a, b) => a.rent - b.rent);
        break;
      case 'price_desc':
        list.sort((a, b) => b.rent - a.rent);
        break;
      case 'area_desc':
        list.sort((a, b) => (b.sqft || 0) - (a.sqft || 0));
        break;
      default:
        list.sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  }, [allProperties, appliedQuery, activeType, maxBudget, onlyAvailable, sortBy]);

  const savedProperties = useMemo(
    () => allProperties.filter((p) => savedIds.includes(p.id)),
    [allProperties, savedIds]
  );

  const sym = settings.currencySymbol || '₹';
  const availableCount = allProperties.filter((p) => p.status === 'Available').length;
  const uniqueAreas = new Set(allProperties.map((p) => p.areaName)).size;

  // ---------- ADMIN ROUTE ----------
  if (route.startsWith('/admin')) {
    if (!authChecked) {
      return (
        <div className="login-page">
          <div style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Loading admin console...</div>
        </div>
      );
    }
    if (!admin) {
      return (
        <>
          <AdminLogin
            settings={settings}
            onSuccess={(loggedInAdmin) => {
              setAdmin(loggedInAdmin);
              notify(`Welcome back, ${loggedInAdmin.name}!`);
            }}
            onBackHome={() => {
              loadMetaAndListings();
              navigate('/');
            }}
          />
          <ToastContainer toasts={toasts} />
        </>
      );
    }
    return (
      <>
        <AdminDashboard
          admin={admin}
          settings={settings}
          amenityOptions={amenityOptions}
          presetGallery={presetGallery}
          onSettingsUpdated={(newSettings, newAdmin) => {
            setSettings(newSettings);
            if (newAdmin) setAdmin(newAdmin);
          }}
          onBackHome={() => {
            loadMetaAndListings();
            navigate('/');
          }}
          onLogout={() => {
            setAdmin(null);
            notify('Signed out.');
          }}
          onNotify={notify}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  // ---------- PUBLIC STOREFRONT ----------
  return (
    <div>
      <Navbar
        settings={settings}
        activeNav={activeType}
        onNavigate={navigate}
        onFilterSelect={handleNavFilter}
        savedCount={savedProperties.length}
        onOpenSaved={() => setShowSavedDrawer(true)}
        onOpenGeneralEnquiry={() => setShowGeneralEnquiry(true)}
      />

      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div className="hero-shell">
            <img className="hero-bg" src={assetUrl('/images/hero.jpg')} alt="Sunlit modern apartment living room" />
            <div className="hero-overlay" />

            <div className="hero-content">
              <div className="hero-eyebrow">
                <Sparkles size={13} /> Zero Brokerage · Direct Verified Listings
              </div>
              <h1 className="hero-title">{settings.heroTitle}</h1>
              <p className="hero-subtitle">{settings.heroSubtitle}</p>
            </div>

            <form className="search-bar" onSubmit={handleSearchSubmit}>
              <div className="search-field">
                <label className="search-label" htmlFor="hero-q">Location or Keyword</label>
                <input
                  id="hero-q"
                  className="search-input"
                  placeholder="Indiranagar, 2 BHK, Studio..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>
              <div className="search-field">
                <label className="search-label" htmlFor="hero-type">Property Type</label>
                <select
                  id="hero-type"
                  className="search-input"
                  value={activeType}
                  onChange={(e) => setActiveType(e.target.value)}
                >
                  <option value="All">All Types</option>
                  <option value="Flat">Flats / Apartments</option>
                  <option value="Studio">Studio / 1 RK</option>
                  <option value="Private Room">Private Room</option>
                  <option value="Shared Room / PG">Shared Room / PG</option>
                </select>
              </div>
              <div className="search-field">
                <label className="search-label" htmlFor="hero-budget">Max Monthly Rent</label>
                <select
                  id="hero-budget"
                  className="search-input"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                >
                  <option value="">Any Budget</option>
                  <option value="12000">Up to {formatMoney(12000, sym)}</option>
                  <option value="20000">Up to {formatMoney(20000, sym)}</option>
                  <option value="30000">Up to {formatMoney(30000, sym)}</option>
                  <option value="45000">Up to {formatMoney(45000, sym)}</option>
                  <option value="60000">Up to {formatMoney(60000, sym)}</option>
                </select>
              </div>
              <button className="btn btn-primary search-submit" type="submit">
                <Search size={17} /> Search
              </button>
            </form>

            <div className="hero-stats">
              <span className="hero-stat"><CheckCircle2 size={15} /> {availableCount} Ready-to-Move Homes</span>
              <span className="hero-stat"><MapPin size={15} /> {uniqueAreas} Prime Neighborhoods</span>
              <span className="hero-stat"><ShieldCheck size={15} /> 100% Owner-Listed & Inspected</span>
            </div>
          </div>
        </div>
      </section>

      {/* Listings Grid */}
      <section className="listings-section" id="listings">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Explore Available Rentals</h2>
              <p className="section-sub">
                Showing {filteredProperties.length} {filteredProperties.length === 1 ? 'property' : 'properties'}
                {appliedQuery ? ` matching “${appliedQuery}”` : ''}
                {activeType !== 'All' ? ` in ${activeType}` : ''}
              </p>
            </div>
            {(appliedQuery || activeType !== 'All' || maxBudget || onlyAvailable) && (
              <button className="btn btn-secondary btn-sm" onClick={resetFilters}>
                Clear all filters
              </button>
            )}
          </div>

          <div className="filter-strip">
            <div className="chip-group">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  className={`chip ${activeType === chip ? 'active' : ''}`}
                  onClick={() => setActiveType(chip)}
                >
                  {chip}
                </button>
              ))}
              <button
                className={`chip ${onlyAvailable ? 'active' : ''}`}
                onClick={() => setOnlyAvailable((v) => !v)}
              >
                Available Now
              </button>
            </div>

            <div className="sort-control">
              <SlidersHorizontal size={15} />
              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort properties"
              >
                <option value="featured">Featured & Newest</option>
                <option value="price_asc">Rent: Low to High</option>
                <option value="price_desc">Rent: High to Low</option>
                <option value="area_desc">Largest Area</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <p style={{ margin: 0 }}>Loading curated rental listings...</p>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="empty-state">
              <h3>No properties match your filters</h3>
              <p>Try broadening your budget or area, or share your requirement for a quick callback.</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                <button className="btn btn-secondary" onClick={resetFilters}>Reset Filters</button>
                <button className="btn btn-primary" onClick={() => setShowGeneralEnquiry(true)}>Tell Us What You Need</button>
              </div>
            </div>
          ) : (
            <div className="property-grid">
              {filteredProperties.map((prop) => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  currencySymbol={sym}
                  isSaved={savedIds.includes(prop.id)}
                  onToggleSave={toggleSave}
                  onView={(p) => {
                    setDetailInitialTab('enquiry');
                    setSelectedProperty(p);
                  }}
                  onEnquire={(p) => {
                    setDetailInitialTab('enquiry');
                    setSelectedProperty(p);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="how-section">
        <div className="container">
          <div style={{ maxWidth: 620 }}>
            <h2 className="section-title">Renting made calm, clear & direct</h2>
            <p className="section-sub">No endless broker calls or hidden surprises. Everything from rent breakup to visit booking happens right here.</p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">01</div>
              <h3>Shortlist verified homes</h3>
              <p>Filter flats, studios, private rooms, or PG beds with real photos, clear deposit terms, and nearby landmark distances.</p>
            </div>
            <div className="step-card">
              <div className="step-num">02</div>
              <h3>Book a free visit or video tour</h3>
              <p>Pick your preferred date and time slot directly on any property page. Choose in-person walkthrough or live WhatsApp video.</p>
            </div>
            <div className="step-card">
              <div className="step-num">03</div>
              <h3>Raise enquiry & move in</h3>
              <p>Send questions with your move-in date, receive an instant reference ID, finalize paperwork cleanly, and collect your keys.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Requirement Banner */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-banner">
            <div>
              <h2>Didn’t find the exact flat or room yet?</h2>
              <p>Share your target neighborhood, budget, and move-in date. We’ll notify you as soon as a matching property becomes available.</p>
            </div>
            <div className="cta-actions">
              <button className="btn btn-white" onClick={() => setShowGeneralEnquiry(true)}>
                Raise General Enquiry <ArrowRight size={16} />
              </button>
              {settings.whatsapp && (
                <a
                  className="btn btn-warm"
                  href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Hi ${settings.brandName}, I am looking for a flat/room on rent.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp Chat
                </a>
              )}
              {settings.phone && (
                <a className="btn btn-outline-white" href={`tel:${settings.phone.replace(/\s+/g, '')}`}>
                  <Phone size={15} /> {settings.phone}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span className="brand-mark">
                  <Home size={19} />
                </span>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: '#fff' }}>
                  {settings.brandName}
                </span>
              </div>
              <p style={{ margin: 0, maxWidth: 380, fontSize: 14 }}>{settings.tagline}</p>
            </div>

            <div>
              <h4>Quick Links</h4>
              <ul className="footer-list">
                <li><button className="footer-link" onClick={() => handleNavFilter('Flat')}>Flats & Apartments</button></li>
                <li><button className="footer-link" onClick={() => handleNavFilter('Studio')}>Studios & 1 RK</button></li>
                <li><button className="footer-link" onClick={() => handleNavFilter('Private Room')}>Private Rooms</button></li>
                <li><button className="footer-link" onClick={() => handleNavFilter('Shared Room / PG')}>Shared / PG</button></li>
                <li><button className="footer-link" onClick={() => navigate('/admin')}>Admin Console</button></li>
              </ul>
            </div>

            <div>
              <h4>Contact & Office</h4>
              <ul className="footer-list">
                <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={14} /> {settings.phone}</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={14} /> {settings.email}</li>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}><MapPin size={14} style={{ marginTop: 3, flexShrink: 0 }} /> {settings.officeAddress}</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Clock size={14} /> {settings.officeHours}</li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} {settings.brandName}. All rights reserved.</span>
            <span>Direct rental listings · Zero brokerage</span>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      {selectedProperty && (
        <PropertyDetailModal
          property={selectedProperty}
          settings={settings}
          initialTab={detailInitialTab}
          isSaved={savedIds.includes(selectedProperty.id)}
          onToggleSave={toggleSave}
          onClose={() => {
            setSelectedProperty(null);
            if (route.startsWith('/property/')) navigate('/');
          }}
          onNotify={notify}
        />
      )}

      {showGeneralEnquiry && (
        <GeneralEnquiryModal
          settings={settings}
          onClose={() => setShowGeneralEnquiry(false)}
          onNotify={notify}
        />
      )}

      {showSavedDrawer && (
        <SavedDrawer
          properties={savedProperties}
          currencySymbol={sym}
          onClose={() => setShowSavedDrawer(false)}
          onRemove={toggleSave}
          onView={(prop) => {
            setShowSavedDrawer(false);
            setDetailInitialTab('enquiry');
            setSelectedProperty(prop);
          }}
          onEnquire={(prop) => {
            setShowSavedDrawer(false);
            setDetailInitialTab('enquiry');
            setSelectedProperty(prop);
          }}
        />
      )}

      <ToastContainer toasts={toasts} />
    </div>
  );
}

function ToastContainer({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
          <CheckCircle2 size={16} />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
