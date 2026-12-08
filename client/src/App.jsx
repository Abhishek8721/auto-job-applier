import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AutomationProvider, useAutomation } from './context/AutomationContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import WakeupBanner from './components/WakeupBanner.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import LogsPage from './pages/LogsPage.jsx';

function Shell() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { jobs, history, logs, serverHealth } = useAutomation();

  const counts = {
    jobs: jobs.length,
    history: history.length,
    logs: logs.length,
  };

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50/70 text-slate-900">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          counts={counts}
          serverHealth={serverHealth}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50">
            <Sidebar
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              counts={counts}
              serverHealth={serverHealth}
            />
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        <div className="flex items-center lg:hidden px-4 py-2 border-b border-slate-200 bg-[#0B1120] text-white justify-between">
          <span className="text-sm font-semibold">RemoteApply AI</span>
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <TopBar activeTab={activeTab} />

        <main className="flex-1 p-6 space-y-6 bg-slate-50/40">
          <WakeupBanner onOpenProfile={() => setActiveTab('profile')} />

          {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
          {activeTab === 'jobs' && <JobsPage />}
          {activeTab === 'history' && <HistoryPage />}
          {activeTab === 'profile' && <ProfilePage />}
          {activeTab === 'settings' && <SettingsPage />}
          {activeTab === 'logs' && <LogsPage />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AutomationProvider>
      <Shell />
    </AutomationProvider>
  );
}
