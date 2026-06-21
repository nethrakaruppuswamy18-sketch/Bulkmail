import React, { useState, useEffect } from 'react';
import {
  Sliders,
  LogOut,
  ShieldAlert,
  Key,
  Globe,
  HelpCircle,
  Check,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Server,
  FileText,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  Database
} from 'lucide-react';

interface SettingsProps {
  email: string;
  token: string;
  onSignOut: () => void;
}

export default function Settings({ email, token, onSignOut }: SettingsProps) {
  const [host, setHost] = useState('');
  const [port, setPort] = useState(587);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [from, setFrom] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Connection states
  const [isUsingEnv, setIsUsingEnv] = useState(true);
  const [hasStoredPass, setHasStoredPass] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);

  // MongoDB state managers
  const [mongoUri, setMongoUri] = useState('');
  const [isMongoConnected, setIsMongoConnected] = useState(false);
  const [mongoError, setMongoError] = useState<string | null>(null);
  const [loadingMongo, setLoadingMongo] = useState(true);
  const [isSavingMongo, setIsSavingMongo] = useState(false);
  const [isTestingMongo, setIsTestingMongo] = useState(false);
  const [isResettingMongo, setIsResettingMongo] = useState(false);
  const [mongoFeedback, setMongoFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showMongoUri, setShowMongoUri] = useState(false);

  // Action status indicators
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const fetchSmtpSettings = async () => {
      try {
        setLoadingSettings(true);
        const res = await fetch('/api/settings/smtp', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setHost(data.host || '');
          setPort(data.port || 587);
          setUser(data.user || '');
          setFrom(data.from || 'no-reply@mailsender.local');
          setIsUsingEnv(data.isUsingEnv ?? true);
          setHasStoredPass(data.hasPass ?? false);
          if (data.hasPass) {
            setPass('••••••••');
          } else {
            setPass('');
          }
        }
      } catch (err) {
        console.error('Error fetching SMTP settings:', err);
      } finally {
        setLoadingSettings(false);
      }
    };

    const fetchMongoSettings = async () => {
      try {
        setLoadingMongo(true);
        const res = await fetch('/api/settings/mongodb', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setMongoUri(data.uri || '');
          setIsMongoConnected(data.isConnected ?? false);
          setMongoError(data.error || null);
        }
      } catch (err) {
        console.error('Error fetching MongoDB settings:', err);
      } finally {
        setLoadingMongo(false);
      }
    };

    fetchSmtpSettings();
    fetchMongoSettings();
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/settings/smtp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ host, port, user, pass, from }),
      });

      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: data.message || 'SMTP settings securely saved!' });
        setIsUsingEnv(false);
        if (pass && pass !== '••••••••' && pass !== '********') {
          setHasStoredPass(true);
          setPass('••••••••');
        }
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to save SMTP settings.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Network error occurred while saving configuration.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!host || !port || !user) {
      setFeedback({ type: 'error', message: 'Host, Port, and User are required to initiate test!' });
      return;
    }

    setIsTesting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/settings/smtp/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ host, port, user, pass }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: 'Connection Verified! Handshake established successfully.'
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'Connection failed. Please check host address, login, and firewall ports.'
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Network failed to probe remote server.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleResetToSandbox = async () => {
    if (!window.confirm('Clear custom SMTP configuration and roll back to default system sandbox mode?')) {
      return;
    }

    setIsResetting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/settings/smtp/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (res.ok) {
        setHost('');
        setPort(587);
        setUser('');
        setPass('');
        setFrom('no-reply@mailsender.local');
        setHasStoredPass(false);
        setIsUsingEnv(true);
        setFeedback({ type: 'success', message: 'Reverted back to safe simulated local Sandbox mode.' });
      } else {
        setFeedback({ type: 'error', message: 'Failed to reset settings.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Network connection interrupted.' });
    } finally {
      setIsResetting(false);
    }
  };

  const handleSaveMongo = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingMongo(true);
    setMongoFeedback(null);

    try {
      const res = await fetch('/api/settings/mongodb', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uri: mongoUri }),
      });

      const data = await res.json();
      if (res.ok) {
        setMongoFeedback({ type: 'success', message: data.message || 'MongoDB server connection established successfully!' });
        setIsMongoConnected(true);
        setMongoError(null);
        if (mongoUri && !mongoUri.includes('••••••••')) {
          setMongoUri(mongoUri.replace(/\/\/([^:]+):([^@]+)@/, '//••••••••:••••••••@'));
        }
      } else {
        setMongoFeedback({ type: 'error', message: data.error || 'Failed to connect to MongoDB cluster.' });
      }
    } catch (err) {
      setMongoFeedback({ type: 'error', message: 'Network error occurred while saving configuration.' });
    } finally {
      setIsSavingMongo(false);
    }
  };

  const handleTestMongoConnection = async () => {
    if (!mongoUri) {
      setMongoFeedback({ type: 'error', message: 'MongoDB connection URI is required to run tests!' });
      return;
    }

    setIsTestingMongo(true);
    setMongoFeedback(null);

    try {
      const res = await fetch('/api/settings/mongodb/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uri: mongoUri }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMongoFeedback({
          type: 'success',
          message: 'Database connection confirmed and verified!'
        });
      } else {
        setMongoFeedback({
          type: 'error',
          message: data.error || 'Connection failed. Verify address, port, and security credentials.'
        });
      }
    } catch (err) {
      setMongoFeedback({ type: 'error', message: 'Network failed to ping remote cluster database.' });
    } finally {
      setIsTestingMongo(false);
    }
  };

  const handleResetMongo = async () => {
    if (!window.confirm('Disconnect custom MongoDB Cluster and roll back to default safe simulated local JSON storage?')) {
      return;
    }

    setIsResettingMongo(true);
    setMongoFeedback(null);

    try {
      const res = await fetch('/api/settings/mongodb/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (res.ok) {
        setMongoUri('');
        setIsMongoConnected(false);
        setMongoError(null);
        setMongoFeedback({ type: 'success', message: 'Disconnected! Reverted back to safe local database storage.' });
      } else {
        setMongoFeedback({ type: 'error', message: 'Failed to reset settings.' });
      }
    } catch (err) {
      setMongoFeedback({ type: 'error', message: 'Network connection interrupted.' });
    } finally {
      setIsResettingMongo(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in" id="settings-component">
      {/* Top Banner section */}
      <div className="pb-2 border-b border-purple-500/10" id="settings-heading">
        <h2 className="text-3xl font-bold text-white font-display">
          System Configuration
        </h2>
        <p className="text-gray-400 mt-1 text-sm">
          Wire up dynamic email delivery servers or safely preview dispatch sequences inside local sandbox mode.
        </p>
      </div>

      {loadingSettings ? (
        <div className="flex flex-col items-center justify-center py-20 bg-purple-950/5 border border-purple-500/10 rounded-2xl" id="settings-loader-container">
          <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          <p className="text-gray-400 text-sm mt-3 font-mono">Syncing active SMTP gateways...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="settings-grid">
          {/* Main SMTP Config Forms section */}
          <div className="glass-card rounded-2xl p-6 lg:col-span-2 space-y-6" id="smtp-setup-panel">
            <div className="flex justify-between items-start flex-wrap gap-4">
              <div>
                <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                  <Server className="w-5 h-5 text-purple-400" />
                  Mailing SMTP Gateways
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Connect your real outbox server (Gmail, SendGrid, Mailgun) to dispatch physical bulk messages.
                </p>
              </div>

              {/* Status Indicator */}
              <div
                className={`px-3 py-1.5 rounded-xl border text-xs font-sans font-medium flex items-center gap-1.5 ${
                  isUsingEnv
                    ? 'bg-purple-950/20 border-purple-500/20 text-purple-300'
                    : 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300'
                }`}
                id="smtp-gateways-status"
              >
                <div className={`w-2 h-2 rounded-full ${isUsingEnv ? 'bg-purple-400 animate-pulse' : 'bg-emerald-400'}`} />
                {isUsingEnv ? 'Local Sandbox' : 'SMTP Active'}
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4" id="smtp-setup-form">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Host */}
                <div className="md:col-span-2" id="host-input-container">
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                    SMTP Host Address
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. smtp.gmail.com or smtp.sendgrid.net"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl px-4 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                    id="smtp-host-input"
                  />
                </div>

                {/* Port */}
                <div id="port-input-container">
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                    Server Port
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="587 / 465 / 25"
                    value={port || ''}
                    onChange={(e) => setPort(parseInt(e.target.value) || 0)}
                    className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl px-4 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                    id="smtp-port-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* SMTP User */}
                <div id="user-input-container">
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>SMTP Username</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. keyuser@domain.com or SendGrid apiKey"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl px-4 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                    id="smtp-user-input"
                  />
                </div>

                {/* Password / API Key */}
                <div id="password-input-container">
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>SMTP API / Secret Key</span>
                    {hasStoredPass && (
                      <span className="text-[10px] text-emerald-400 lowercase font-sans">
                        (saved)
                      </span>
                    )}
                  </label>
                  <div className="relative" id="password-input-wrapper">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={!hasStoredPass}
                      placeholder={hasStoredPass ? '••••••••' : 'Enter app secret or API key'}
                      value={pass}
                      onChange={(e) => setPass(e.target.value)}
                      className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl pl-4 pr-10 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                      id="smtp-pass-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-all outline-none"
                      id="password-visibility-toggle"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sender address */}
              <div id="sender-input-container">
                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                  Sender From Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. verified-sender@yourdomain.com"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl px-4 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                  id="smtp-from-input"
                />
                <span className="text-[10px] text-gray-400 font-mono mt-1 block">
                  Important: Ensure this address is allowed or verified in your SMTP provider dashboard.
                </span>
              </div>

              {/* Command responses and error notices */}
              {feedback && (
                <div
                  className={`p-4 rounded-xl text-xs font-medium border flex items-center gap-3 animate-fade-in ${
                    feedback.type === 'success'
                      ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-200'
                      : 'bg-rose-955/35 border-rose-500/20 text-rose-200'
                  }`}
                  id="smtp-feedback-panel"
                >
                  {feedback.type === 'success' ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0" />
                  )}
                  <p className="leading-relaxed">{feedback.message}</p>
                </div>
              )}

              {/* Action Buttons row */}
              <div className="pt-2 flex flex-wrap gap-3 items-center justify-between" id="action-buttons-container">
                <div className="flex gap-2.5">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 bg-gradient-to-tr from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50"
                    id="save-settings-button"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    Save Credentials
                  </button>

                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={isTesting || !host || !user}
                    className="px-5 py-2.5 bg-purple-950/30 border border-purple-500/20 hover:bg-purple-900/30 hover:border-purple-500/40 text-purple-300 hover:text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all disabled:opacity-40"
                    id="test-connection-button"
                  >
                    {isTesting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    Test Connection
                  </button>
                </div>

                {!isUsingEnv && (
                  <button
                    type="button"
                    onClick={handleResetToSandbox}
                    disabled={isResetting}
                    className="px-4 py-2 border border-rose-500/20 bg-rose-955/10 hover:bg-rose-950/20 text-rose-300 rounded-xl text-xs font-medium cursor-pointer flex items-center gap-1.5 transition-all outline-none"
                    id="reset-sandbox-button"
                  >
                    Disconnect & Go Offline
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* MongoDB Storage Core Section */}
          <div className="glass-card rounded-2xl p-6 lg:col-span-2 space-y-6 animate-fade-in" id="mongodb-setup-panel">
            <div className="flex justify-between items-start flex-wrap gap-4">
              <div>
                <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-purple-400" />
                  Database Configuration
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Connect your live cloud MongoDB Atlas Cluster database to sync templates, statistics, and dispatch registers globally.
                </p>
              </div>

              {/* Status Indicator */}
              <div
                className={`px-3 py-1.5 rounded-xl border text-xs font-sans font-medium flex items-center gap-1.5 ${
                  isMongoConnected
                    ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300'
                    : 'bg-purple-950/20 border-purple-500/20 text-purple-300'
                }`}
                id="mongo-core-status"
              >
                <div className={`w-2 h-2 rounded-full ${isMongoConnected ? 'bg-emerald-400 animate-pulse' : 'bg-purple-400'}`} />
                {isMongoConnected ? 'Cloud Storage' : 'Local Storage'}
              </div>
            </div>

            {mongoError && (
              <div className="p-3 bg-rose-955/15 border border-rose-500/10 text-rose-300 rounded-xl text-xs font-mono" id="mongo-fallback-error-banner">
                ⚠️ Connection Problem: {mongoError}. Falling back automatically to local system database storage.
              </div>
            )}

            <form onSubmit={handleSaveMongo} className="space-y-4" id="mongodb-setup-form">
              <div id="mongo-uri-input-container">
                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>MongoDB Connection string URI</span>
                </label>
                <div className="relative" id="mongo-uri-input-wrapper">
                  <input
                    type={showMongoUri ? 'text' : 'password'}
                    required
                    placeholder="mongodb+srv://user:pass@cluster0.abc.mongodb.net/bulkmail"
                    value={mongoUri}
                    onChange={(e) => setMongoUri(e.target.value)}
                    className="w-full bg-black/40 border border-purple-500/10 focus:border-purple-500/30 rounded-xl pl-4 pr-10 py-2.5 text-sm font-medium text-white placeholder-gray-500 font-mono transition-all outline-none"
                    id="mongo-uri-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMongoUri(!showMongoUri)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-all outline-none"
                    id="mongo-password-visibility-toggle"
                  >
                    {showMongoUri ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-gray-400 font-mono mt-1.5 block">
                  Supports replication clusters, SRV records, connection configurations, and MongoDB Atlas databases.
                </span>
              </div>

              {/* Command responses and error notices */}
              {mongoFeedback && (
                <div
                  className={`p-4 rounded-xl text-xs font-medium border flex items-center gap-3 animate-fade-in ${
                    mongoFeedback.type === 'success'
                      ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-200'
                      : 'bg-rose-955/35 border-rose-500/20 text-rose-200'
                  }`}
                  id="mongo-feedback-panel"
                >
                  {mongoFeedback.type === 'success' ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0" />
                  )}
                  <p className="leading-relaxed">{mongoFeedback.message}</p>
                </div>
              )}

              {/* Action Buttons row */}
              <div className="pt-2 flex flex-wrap gap-3 items-center justify-between" id="mongo-action-buttons-container">
                <div className="flex gap-2.5">
                  <button
                    type="submit"
                    disabled={isSavingMongo}
                    className="px-5 py-2.5 bg-gradient-to-tr from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50"
                    id="save-mongo-button"
                  >
                    {isSavingMongo ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    Save & Connect Cluster
                  </button>

                  <button
                    type="button"
                    onClick={handleTestMongoConnection}
                    disabled={isTestingMongo || !mongoUri}
                    className="px-5 py-2.5 bg-purple-950/30 border border-purple-500/20 hover:bg-purple-900/30 hover:border-purple-500/40 text-purple-300 hover:text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all disabled:opacity-40"
                    id="test-mongo-button"
                  >
                    {isTestingMongo ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    Test Connection
                  </button>
                </div>

                {mongoUri && (
                  <button
                    type="button"
                    onClick={handleResetMongo}
                    disabled={isResettingMongo}
                    className="px-4 py-2 border border-rose-500/20 bg-rose-955/10 hover:bg-rose-950/20 text-rose-300 rounded-xl text-xs font-medium cursor-pointer flex items-center gap-1.5 transition-all outline-none"
                    id="reset-mongo-button"
                  >
                    Disconnect & Reset
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Right side helper layout panel */}
          <div className="space-y-6" id="settings-sidebar">
            {/* Active profile card */}
            <div className="glass-card rounded-2xl p-6 space-y-4" id="admin-profile-card">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-widest font-display">
                Sender Profile
              </h3>

              <div className="p-4 rounded-xl bg-purple-950/10 border border-purple-500/10 space-y-3">
                <div className="flex gap-2.5 items-center">
                  <div className="w-10 h-10 bg-gradient-to-tr from-purple-600 to-blue-500 rounded-lg flex items-center justify-center font-display font-bold text-white shadow shadow-purple-500/10">
                    USR
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-400 uppercase tracking-widest font-sans text-[9px]">Active Session</p>
                    <p className="text-sm font-bold text-white truncate my-0.5">{email}</p>
                  </div>
                </div>
              </div>

              {/* Logout button */}
              <button
                onClick={onSignOut}
                className="w-full py-2.5 border border-rose-500/20 hover:border-rose-500/40 bg-rose-955/20 hover:bg-rose-950/30 text-rose-300 rounded-xl text-xs font-semibold cursor-pointer flex justify-center items-center gap-2 transition-all font-sans"
                id="sign-out-trigger"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>

            {/* Quick guide on generating API credentials */}
            <div className="glass-card rounded-2xl p-6 space-y-4" id="smtp-setup-guide">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-widest flex items-center gap-2 font-display">
                <HelpCircle className="w-4 h-4 text-purple-400" />
                SMTP Guidelines
              </h3>

              <div className="space-y-4 text-xs text-gray-400 leading-relaxed font-sans">
                <div className="space-y-1">
                  <p className="font-bold text-white">📧 Gmail Setup:</p>
                  <p>1. Enable 2-Step Verification in Google Account Settings.</p>
                  <p>2. Create an <b>App Password</b> underneath Search passwords.</p>
                  <p>3. Use <b>smtp.gmail.com</b>, port <b>587</b>, and use this App Password as API Key.</p>
                </div>

                <div className="space-y-1 border-t border-purple-500/10 pt-3">
                  <p className="font-bold text-white">⚡ SendGrid Setup:</p>
                  <p>1. Log into SendGrid dashboard, go to <i>Settings &gt; API Keys</i>.</p>
                  <p>2. Create a restricted key with Mail Send authorization access.</p>
                  <p>3. Use <b>smtp.sendgrid.net</b>, port <b>587</b>, Username <b>apikey</b>, then paste the full key.</p>
                </div>

                <div className="space-y-1 border-t border-purple-500/10 pt-3 text-[10px] text-purple-300 font-mono">
                  💡 Dynamic databases store passwords with standard safety. Leave password set to <b>`••••••••`</b> to preserve your existing stored key value while updating metadata.
                </div>
              </div>
            </div>

            {/* Dashboard Tips */}
            <div className="glass-card rounded-2xl p-6 space-y-3.5" id="security-gates-overview">
              <h4 className="text-xs font-bold text-gray-300 uppercase tracking-widest flex items-center gap-1.5 font-display">
                <Check className="w-4 h-4 text-purple-400" />
                Useful Tips
              </h4>

              <div className="text-xs text-gray-400 space-y-2 leading-relaxed">
                <p>
                  Customize your campaign's email by designing reusable templates under the <b>Templates</b> page.
                </p>
                <p>
                  Import bulk recipients directly by uploading a list in <b className="text-white">.CSV</b> or <b className="text-white">.TXT</b> format inside the composer. 
                </p>
                <p>
                  To preview how emails render in a browser before hitting your recipients, route emails through the <b className="text-white">Mail Sandbox</b> layout.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
