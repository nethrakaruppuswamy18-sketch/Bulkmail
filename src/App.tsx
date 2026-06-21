import React, { useState, useEffect } from 'react';
import { LayoutDashboard, PenTool, History, BarChart3, FileText, Inbox, Settings as ConfigIcon, LogOut, Menu, X, KeyRound, CheckCircle, AlertCircle } from 'lucide-react';
import Login from './components/Login.js';
import Dashboard from './components/Dashboard.js';
import ComposeMail from './components/ComposeMail.js';
import EmailHistory from './components/EmailHistory.js';
import Analytics from './components/Analytics.js';
import EmailTemplates from './components/EmailTemplates.js';
import MailSandbox from './components/MailSandbox.js';
import Settings from './components/Settings.js';
import { AuthState, EmailTemplate } from './types.js';

export default function App() {
  const [auth, setAuth] = useState<AuthState>({
    token: localStorage.getItem('smtp_admin_token'),
    user: null,
    loading: true,
  });

  const [activeTab, setActiveTab] = useState('Dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);

  // Toast notifications state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const verifyToken = async () => {
      const storedToken = localStorage.getItem('smtp_admin_token');
      if (!storedToken) {
        setAuth({ token: null, user: null, loading: false });
        return;
      }

      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
        });

        if (res.ok) {
          const data = await res.json();
          setAuth({
            token: storedToken,
            user: data.user,
            loading: false,
          });
        } else {
          // Token expired or invalid
          localStorage.removeItem('smtp_admin_token');
          setAuth({ token: null, user: null, loading: false });
        }
      } catch (err) {
        console.error('Core authentication handshake failed', err);
        // Fallback to offline verification or clear token
        setAuth({ token: null, user: null, loading: false });
      }
    };

    verifyToken();
  }, []);

  // Sync templates list from DB
  useEffect(() => {
    if (!auth.token) return;

    const loadTemplates = async () => {
      try {
        const res = await fetch('/api/mail/templates', {
          headers: { Authorization: `Bearer ${auth.token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setTemplates(data || []);
        }
      } catch (err) {
        console.error('Could not load system template catalog', err);
      }
    };

    loadTemplates();
  }, [auth.token]);

  const handleLoginSuccess = (token: string, email: string) => {
    localStorage.setItem('smtp_admin_token', token);
    setAuth({
      token,
      user: { id: 'admin-id', email },
      loading: false,
    });
    showToast('Welcome back!', 'success');
  };

  const handleSignOut = () => {
    localStorage.removeItem('smtp_admin_token');
    setAuth({ token: null, user: null, loading: false });
    showToast('Signed out successfully.', 'success');
  };

  if (auth.loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#0d061f]">
        <div className="w-14 h-14 border-4 border-purple-500 border-t-transparent rounded-full animate-spin shadow-purple-500/20"></div>
        <p className="mt-5 text-sm font-mono text-gray-400">Loading...</p>
      </div>
    );
  }

  // Not logged in -> Render login card
  if (!auth.token) {
    return (
      <div className="min-h-screen bg-[#0a0518]">
        <Login onLoginSuccess={handleLoginSuccess} />
        {toast && (
          <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-2xl flex items-center gap-3 border animate-fade-in ${
            toast.type === 'success' ? 'bg-teal-950/90 border-teal-500/30 text-teal-200' : 'bg-rose-955/90 border-rose-500/30 text-rose-200'
          }`}>
            {toast.type === 'success' ? <CheckCircle className="w-5 h-5 text-teal-400" /> : <AlertCircle className="w-5 h-5 text-rose-400" />}
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        )}
      </div>
    );
  }

  // Define sidebar menus
  const sidebarItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Compose', icon: PenTool, label: 'Compose Mail' },
    { name: 'History', icon: History, label: 'Email History' },
    { name: 'Analytics', icon: BarChart3 },
    { name: 'Templates', icon: FileText, label: 'Email Templates' },
    { name: 'Sandbox', icon: Inbox, label: 'Mail Sandbox' },
    { name: 'Settings', icon: ConfigIcon },
  ];

  return (
    <div className="min-h-screen bg-[#0a0518] text-gray-100 flex relative">
      {/* Sidebar - Desktop Layout */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-purple-500/10 bg-[#0d0724]/75 backdrop-blur-md shrink-0 py-6 px-4 justify-between h-screen sticky top-0 z-40">
        <div className="space-y-8">
          {/* Logo container heading */}
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-500/15">
              <Inbox className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold font-display text-white tracking-wide">
                Bulkmail
              </h1>
              <span className="text-[9px] uppercase tracking-wider font-mono text-purple-400 font-bold block">
                Campaign Sender
              </span>
            </div>
          </div>

          {/* Navigation link options */}
          <nav className="space-y-1.5">
            {sidebarItems.map((item) => {
              const IconComp = item.icon;
              const isSelected = activeTab === item.name;
              return (
                <button
                  key={item.name}
                  onClick={() => setActiveTab(item.name)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-purple-600/20 text-purple-200 border border-purple-500/25 shadow-inner'
                      : 'text-gray-400 hover:text-white hover:bg-purple-950/15'
                  }`}
                >
                  <IconComp className={`w-4 h-4 ${isSelected ? 'text-purple-400' : 'text-gray-400'}`} />
                  <span>{item.label || item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Action controls footer */}
        <div className="pt-6 border-t border-purple-500/10 space-y-3">
          <div className="px-2 pb-1 text-xs">
            <p className="text-gray-400 truncate text-[10px] uppercase font-mono tracking-wider">Identity</p>
            <p className="text-gray-200 font-medium truncate mt-0.5">{auth.user?.email}</p>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full py-2.5 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/20 hover:border-rose-500/35 text-rose-300 rounded-xl text-xs font-semibold cursor-pointer flex justify-center items-center gap-2 transition-all font-sans"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Sidebar overlay - Mobile Layout */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/80 z-50 flex animate-fade-in">
          <div className="w-64 bg-[#0d0724] border-r border-purple-500/10 p-5 flex flex-col justify-between h-full">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center">
                    <Inbox className="w-4 h-4 text-white" />
                  </div>
                  <h2 className="text-xs font-bold text-white uppercase tracking-wider font-display">Bulkmail</h2>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 bg-purple-950 rounded hover:bg-purple-900 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1.5 pt-4">
                {sidebarItems.map((item) => {
                  const IconComp = item.icon;
                  const isSelected = activeTab === item.name;
                  return (
                    <button
                      key={item.name}
                      onClick={() => {
                        setActiveTab(item.name);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-purple-600/20 text-purple-200 border border-purple-500/30'
                          : 'text-gray-400 hover:text-white hover:bg-purple-950/15'
                      }`}
                    >
                      <IconComp className="w-4 h-4 text-purple-400" />
                      <span>{item.label || item.name}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-6 border-t border-purple-500/10 space-y-4">
              <div className="px-1 text-xs text-gray-400 truncate leading-tight">
                <strong className="text-white block font-sans">{auth.user?.email}</strong>
                Logged in
              </div>
              <button
                onClick={handleSignOut}
                className="w-full py-2.5 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-500/15 text-rose-300 rounded-xl text-xs font-semibold cursor-pointer flex justify-center items-center gap-2 transition-all font-mono"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
          {/* Dismiss space clickable right container */}
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)}></div>
        </div>
      )}

      {/* Main viewport panels wrapper config */}
      <main className="flex-1 min-h-screen flex flex-col min-w-0 max-w-full">
        {/* Upper mini navigation section on Mobile displays */}
        <header className="lg:hidden h-16 border-b border-purple-500/10 px-5 bg-[#0d0724]/70 backdrop-blur-md flex items-center justify-between sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center">
              <Inbox className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold text-white tracking-wider font-display">Bulkmail</span>
          </div>

          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 bg-purple-950/40 border border-purple-500/10 rounded-xl text-purple-400 hover:text-white transition-all cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        {/* View cabinet wrapper */}
        <div className="flex-1 p-5 md:p-8 max-w-7xl w-full mx-auto self-start mt-0">
          {activeTab === 'Dashboard' && (
            <Dashboard
              token={auth.token}
              onNavigate={(tab) => {
                const target = sidebarItems.find((s) => s.name === tab || s.label === tab);
                if (target) {
                  setActiveTab(target.name);
                }
              }}
            />
          )}

          {activeTab === 'Compose' && (
            <ComposeMail
              token={auth.token}
              onNavigate={(tab) => setActiveTab(tab)}
              templates={templates}
            />
          )}

          {activeTab === 'History' && <EmailHistory token={auth.token} />}

          {activeTab === 'Analytics' && <Analytics token={auth.token} />}

          {activeTab === 'Templates' && (
            <EmailTemplates
              token={auth.token}
              onTemplatesUpdate={(updated) => setTemplates(updated)}
              initialTemplates={templates}
            />
          )}

          {activeTab === 'Sandbox' && <MailSandbox token={auth.token} />}

          {activeTab === 'Settings' && (
            <Settings
              email={auth.user?.email || 'admin@mailsender.local'}
              token={auth.token || ''}
              onSignOut={handleSignOut}
            />
          )}
        </div>
      </main>

      {/* Floating toast notification alert system */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-2xl flex items-center gap-3 border animate-fade-in ${
          toast.type === 'success' ? 'bg-teal-950/90 border-teal-500/30 text-teal-200' : 'bg-rose-955/90 border-rose-500/30 text-rose-200'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="w-5 h-5 text-teal-400" /> : <AlertCircle className="w-5 h-5 text-rose-400" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
