import { useState } from 'react';
import Budget from './pages/Budget';
import KfsReview from './pages/KfsReview';
import LoanImpact from './pages/LoanImpact';
import Schemes from './pages/Schemes';
import SchemeResults from './pages/SchemeResults';
import Privacy from './pages/Privacy';
import './styles/index.css';

type Tab = 'budget' | 'kfs' | 'impact' | 'schemes' | 'results' | 'privacy';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'budget', label: 'Budget' },
  { id: 'kfs', label: 'KFS review' },
  { id: 'impact', label: 'EMI impact' },
  { id: 'schemes', label: 'Schemes' },
  { id: 'results', label: 'Scheme results' },
  { id: 'privacy', label: 'Privacy' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('budget');

  return (
    <>
      <nav className="app-nav" aria-label="Main navigation">
        <div className="app-nav-inner">
          <span className="app-nav-brand">ArthaCheck</span>
          <div className="app-nav-tabs">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'tab tab--active' : 'tab'}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </nav>
      {tab === 'budget' && <Budget />}
      {tab === 'kfs' && <KfsReview />}
      {tab === 'impact' && <LoanImpact onNavigate={setTab} />}
      {tab === 'schemes' && <Schemes />}
      {tab === 'results' && <SchemeResults onNavigate={setTab} />}
      {tab === 'privacy' && <Privacy />}
    </>
  );
}
