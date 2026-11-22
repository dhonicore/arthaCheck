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

type NavItem = { id: Tab; label: string; icon: string };

const WORKSPACE_TABS: NavItem[] = [
  { id: 'home', label: 'Overview', icon: 'overview' },
  { id: 'budget', label: 'Budget', icon: 'budget' },
  { id: 'kfs', label: 'Documents', icon: 'docs' },
];

const REVIEW_TABS: NavItem[] = [
  { id: 'impact', label: 'EMI Impact', icon: 'impact' },
  { id: 'schemes', label: 'Schemes', icon: 'schemes' },
  { id: 'results', label: 'Results', icon: 'results' },
];

const BOTTOM_TABS: NavItem[] = [
  { id: 'home', label: 'Overview', icon: 'overview' },
  { id: 'budget', label: 'Budget', icon: 'budget' },
  { id: 'kfs', label: 'Docs', icon: 'docs' },
  { id: 'schemes', label: 'Schemes', icon: 'schemes' },
];

const TITLES: Record<Tab, { title: string; sub: string }> = {
  home: { title: 'Overview', sub: 'Your household at a glance' },
  budget: { title: 'Budget', sub: 'Income, spending and surplus' },
  kfs: { title: 'Loan Documents', sub: 'Review and confirm KFS fields' },
  impact: { title: 'EMI Impact', sub: 'Confirmed EMI against your budget' },
  schemes: { title: 'Schemes', sub: 'Optional screening questions' },
  results: { title: 'Scheme Results', sub: 'Preliminary pointers only' },
  privacy: { title: 'Privacy', sub: 'Local data and limitations' },
};

function Icon({ name }: { name: string }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  } as const;
  switch (name) {
    case 'overview':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="6" height="6" rx="1.5" />
          <rect x="11" y="3" width="6" height="4" rx="1.5" />
          <rect x="11" y="9" width="6" height="8" rx="1.5" />
          <rect x="3" y="11" width="6" height="6" rx="1.5" />
        </svg>
      );
    case 'budget':
      return (
        <svg {...common}>
          <path d="M3 6.5h14M3 6.5V5.2A1.2 1.2 0 0 1 4.2 4h11.6A1.2 1.2 0 0 1 17 5.2v9.6a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 14.8V6.5Z" />
          <path d="M13.5 10.5h.01" />
        </svg>
      );
    case 'docs':
      return (
        <svg {...common}>
          <path d="M6 3h6l4 4v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
          <path d="M12 3v4h4" />
          <path d="M8 12h5M8 14.5h5" />
        </svg>
      );
    case 'impact':
      return (
        <svg {...common}>
          <path d="M3 16.5 8 11l3 3 6-7" />
          <path d="M13 7h4v4" />
        </svg>
      );
    case 'schemes':
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="2.2" />
          <circle cx="4.5" cy="5.5" r="1.6" />
          <circle cx="15.5" cy="5.5" r="1.6" />
          <circle cx="4.5" cy="14.5" r="1.6" />
          <circle cx="15.5" cy="14.5" r="1.6" />
        </svg>
      );
    case 'results':
      return (
        <svg {...common}>
          <path d="M4 16.5v-5M8.5 16.5v-9M13 16.5V7.5M17.5 16.5v-12" />
        </svg>
      );
    case 'privacy':
      return (
        <svg {...common}>
          <path d="M10 3 4.5 5.5v5c0 3.4 2.3 5.6 5.5 6.5 3.2-.9 5.5-3.1 5.5-6.5v-5L10 3Z" />
          <path d="M7.8 10l1.6 1.6 2.8-3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="3" />
        </svg>
      );
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [moreOpen, setMoreOpen] = useState(false);

  function go(next: Tab) {
    setTab(next);
    setMoreOpen(false);
  }

  const title = TITLES[tab];

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Site">
        <button type="button" className="brand" onClick={() => go('home')} aria-label="ArthaCheck home">
          <span className="brand-mark" aria-hidden="true">
            ₹
          </span>
          ArthaCheck
        </button>
        <nav aria-label="Workspace">
          <p className="side-label">Workspace</p>
          <div className="side-section">
            {WORKSPACE_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="side-link"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => go(item.id)}
              >
                <Icon name={item.icon} />
                {item.label}
              </button>
            ))}
          </div>
        </nav>
        <nav aria-label="Review">
          <p className="side-label">Review</p>
          <div className="side-section">
            {REVIEW_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="side-link"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => go(item.id)}
              >
                <Icon name={item.icon} />
                {item.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="side-foot">
          <nav aria-label="Settings">
            <button
              type="button"
              className="side-link"
              aria-current={tab === 'privacy' ? 'page' : undefined}
              onClick={() => go('privacy')}
            >
              <Icon name="privacy" />
              Privacy
            </button>
          </nav>
          <p>Local only · no account · you confirm every number.</p>
        </div>
      </aside>

      <div className="shell-body">
        <header className="topbar">
          <div className="topbar-inner">
            <button type="button" className="brand" onClick={() => go('home')} aria-label="ArthaCheck home">
              <span className="brand-mark" aria-hidden="true">
                ₹
              </span>
              ArthaCheck
            </button>
            <div>
              <p className="topbar-title">{title.title}</p>
              <p className="topbar-sub">{title.sub}</p>
            </div>
            <div className="topbar-action" aria-hidden="true" />
          </div>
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
            ArthaCheck runs on this device. No account, no uploads beyond your KFS file, no decisions
            made for you.
          </div>
        </footer>
      </div>

      <nav className="tabbar" aria-label="Primary">
        {BOTTOM_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="tabbar-link"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => go(item.id)}
          >
            <Icon name={item.icon} />
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="tabbar-link"
          aria-expanded={moreOpen}
          aria-current={
            tab === 'impact' || tab === 'results' || tab === 'privacy' ? 'page' : undefined
          }
          onClick={() => setMoreOpen((open) => !open)}
        >
          <Icon name="results" />
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="More sections"
            onClick={(event) => event.stopPropagation()}
          >
            <h2>More</h2>
            <button type="button" className="sheet-link" onClick={() => go('impact')}>
              <Icon name="impact" />
              EMI Impact
            </button>
            <button type="button" className="sheet-link" onClick={() => go('results')}>
              <Icon name="results" />
              Scheme Results
            </button>
            <button type="button" className="sheet-link" onClick={() => go('privacy')}>
              <Icon name="privacy" />
              Privacy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
