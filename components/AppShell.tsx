'use client';

import { useState } from 'react';
import { ToastProvider } from './Toast';
import DashboardPage from './pages/DashboardPage';
import SchedulePage from './pages/SchedulePage';
import CoachesPage from './pages/CoachesPage';
import PaymentsPage from './pages/PaymentsPage';
import InvoicesPage from './pages/InvoicesPage';
import ClassTypesPage from './pages/ClassTypesPage';

type Page = 'dashboard' | 'schedule' | 'coaches' | 'payments' | 'invoices' | 'classtypes';

const NAV: { id: Page; label: string; icon: string; section?: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '◈', section: 'Main' },
  { id: 'schedule',  label: 'Schedule',  icon: '◷' },
  { id: 'coaches',   label: 'Coaches',   icon: '◉' },
  { id: 'payments',  label: 'Payments',  icon: '◎', section: 'Finance' },
  { id: 'invoices',  label: 'Invoices',  icon: '◫' },
  { id: 'classtypes',label: 'Class Types', icon: '◧', section: 'Setup' },
];

// Pages shown in mobile bottom nav (most-used 5)
const MOBILE_NAV: Page[] = ['dashboard', 'schedule', 'coaches', 'payments', 'invoices'];

const PAGE_TITLES: Record<Page, string> = {
  dashboard: 'Dashboard', schedule: 'Schedule', coaches: 'Coaches',
  payments: 'Payments', invoices: 'Invoices', classtypes: 'Class Types',
};

const PAGE_ACTIONS: Record<Page, () => React.ReactNode> = {
  dashboard:  () => null,
  schedule:   () => <button className="btn btn-primary" onClick={() => document.dispatchEvent(new CustomEvent('schedule:new'))}>+ New Session</button>,
  coaches:    () => null,
  payments:   () => null,
  invoices:   () => null,
  classtypes: () => null,
};

export default function AppShell() {
  const [page, setPage] = useState<Page>('dashboard');

  return (
    <ToastProvider>
      <div className="shell">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <div className="logo-mark">🏸 BadmintonCMS</div>
            <div className="logo-sub">Coaching Management</div>
          </div>
          <nav className="nav">
            {NAV.map(item => (
              <div key={item.id}>
                {item.section && <div className="nav-section">{item.section}</div>}
                <div
                  className={`nav-item ${page === item.id ? 'active' : ''}`}
                  onClick={() => setPage(item.id)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  {item.label}
                </div>
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            <div className="user-chip">
              <div className="avatar">AD</div>
              <div className="user-info">
                <div className="uname">Admin</div>
                <div className="urole">Administrator</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="main-col">
          <div className="topbar">
            <div className="page-title">{PAGE_TITLES[page]}</div>
            <div className="topbar-actions">{PAGE_ACTIONS[page]?.()}</div>
          </div>
          <div className="content">
            {page === 'dashboard'  && <DashboardPage onNavigate={p => setPage(p as Page)} />}
            {page === 'schedule'   && <SchedulePage />}
            {page === 'coaches'    && <CoachesPage />}
            {page === 'payments'   && <PaymentsPage />}
            {page === 'invoices'   && <InvoicesPage />}
            {page === 'classtypes' && <ClassTypesPage />}
          </div>
        </div>

        {/* Mobile bottom navigation */}
        <nav className="bottom-nav">
          {MOBILE_NAV.map(id => {
            const item = NAV.find(n => n.id === id)!;
            return (
              <button key={id} className={`bottom-nav-item ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}>
                <span className="bnav-icon">{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </ToastProvider>
  );
}
