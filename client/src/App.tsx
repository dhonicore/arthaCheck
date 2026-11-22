import { useState } from 'react';
import Budget from './pages/Budget';
import Home from './pages/Home';
import KfsReview from './pages/KfsReview';
import LoanImpact from './pages/LoanImpact';
import Privacy from './pages/Privacy';
import SchemeResults from './pages/SchemeResults';
import Schemes from './pages/Schemes';
import './styles/index.css';

export type Tab = 'home' | 'budget' | 'kfs' | 'impact' | 'schemes' | 'results' | 'privacy';

const PRIMARY_TABS: Array<{ id: Tab; label: string }> = [
  { id: 'home', label: 'Overview' },
  { id: 'budget', label: 'Budget' },
  { id: 'kfs', label: 'Documents' },
];

const SECONDARY_TABS: Array<{ id: Tab; label: string }> = [
  { id: 'impact', label: 'EMI Impact' },
  { id: 'schemes', label: 'Schemes' },
  { id: 'results', label: 'Results' },
  { id: 'privacy', label: 'Privacy' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [menuOpen, setMenuOpen] = useState(false);

  function go(next: Tab) {
    setTab(next);
    setMenuOpen(false);
  }

  return (
    <div className={`shell${menuOpen ? ' nav-open' : ''}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={() => go('home')} aria-label="ArthaCheck home">
            <span className="brand-mark" aria-hidden="true">
              ₹
            </span>
            ArthaCheck
          </button>
          <nav className="nav-primary" aria-label="Primary">
            {PRIMARY_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-link"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => go(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <nav className="nav-secondary" aria-label="Secondary">
            {SECONDARY_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-link"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => go(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            className="menu-button"
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
        <span id="site-nav" hidden>
          site navigation
        </span>
      </header>
      <div id="main">
        {tab === 'home' && <Home onNavigate={go} />}
        {tab === 'budget' && <Budget />}
        {tab === 'kfs' && <KfsReview />}
        {tab === 'impact' && <LoanImpact onNavigate={go} />}
        {tab === 'schemes' && <Schemes />}
        {tab === 'results' && <SchemeResults onNavigate={go} />}
        {tab === 'privacy' && <Privacy />}
      </div>
      <footer className="footer">
        <div className="footer-inner">
          ArthaCheck runs on this device. No account, no uploads beyond your KFS file, no decisions made
          for you.
        </div>
      </footer>
    </div>
  );
}
