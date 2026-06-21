import React, { useState } from 'react';
import { Mail, Lock, ShieldAlert, KeyRound, ArrowRight, UserPlus, CheckCircle2 } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (token: string, email: string) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('admin@mailsender.local');
  const [password, setPassword] = useState('admin123');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all credentials fields');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication credential mismatch');
      }

      if (isRegistering) {
        setSuccessMessage(data.message || 'Registration successful! You can now log in.');
        setIsRegistering(false); // Switch to login mode
        setError('');
      } else {
        onLoginSuccess(data.token, data.user.email);
      }
    } catch (err: any) {
      setError(err.message || 'Server network connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-screen flex items-center justify-center min-h-[90vh] px-4 py-12 relative overflow-hidden">
      {/* Decorative Background Glowing Blobs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-600/20 rounded-full blur-[100px] animate-pulse-slow"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-blue-600/20 rounded-full blur-[120px] animate-pulse-slow delay-1000"></div>

      <div className="w-full max-w-md z-10 transition-all duration-300">
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center shadow-xl shadow-purple-500/20 mb-4 animate-bounce-slow">
            <Mail className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold font-display tracking-tight text-white">
            Bulk<span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-blue-400">mail</span>
          </h2>
          <p className="text-gray-400 mt-2 text-sm">
            Deliver campaigns directly to your customers' inbox.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-8 relative border border-purple-500/10">
          {/* Mode Switcher Tabs */}
          <div className="flex border-b border-purple-500/10 mb-6">
            <button
              onClick={() => {
                setIsRegistering(false);
                setError('');
                setSuccessMessage('');
              }}
              className={`flex-1 pb-3 text-sm font-semibold transition-all ${
                !isRegistering
                  ? 'border-b-2 border-purple-500 text-purple-400 font-bold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setIsRegistering(true);
                setError('');
                setSuccessMessage('');
                if (email === 'admin@mailsender.local') {
                  setEmail('');
                }
                if (password === 'admin123') {
                  setPassword('');
                }
              }}
              className={`flex-1 pb-3 text-sm font-semibold transition-all ${
                isRegistering
                  ? 'border-b-2 border-purple-500 text-purple-400 font-bold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <h3 className="text-lg font-medium text-white mb-6 font-display flex items-center gap-2">
            {isRegistering ? (
              <>
                <UserPlus className="w-5 h-5 text-purple-400" />
                Create your account
              </>
            ) : (
              <>
                <KeyRound className="w-5 h-5 text-purple-400" />
                Sign in to your account
              </>
            )}
          </h3>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-sm flex gap-3 items-start animate-fade-in">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
              <div>
                <p className="font-semibold text-red-200">Error</p>
                <p className="text-xs mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-sm flex gap-3 items-start animate-fade-in">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" />
              <div>
                <p className="font-semibold text-emerald-200">Account Ready</p>
                <p className="text-xs mt-0.5">{successMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-gray-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm glass-input text-white focus:outline-none focus:border-purple-500"
                  placeholder="name@example.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm glass-input text-white focus:outline-none focus:border-purple-500"
                  placeholder="Enter your password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all cursor-pointer shadow-lg shadow-purple-950/50 flex justify-center items-center gap-2 font-display disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Please wait...</span>
                </>
              ) : (
                <>
                  <span>{isRegistering ? 'Sign Up' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Subtle Tip Footnote */}
          {!isRegistering && (
            <div className="mt-6 text-center">
              <p className="text-[11px] text-gray-500 font-sans">
                Tip: You can register a new account or sign in using <span className="text-purple-400/80 font-mono">admin@mailsender.local</span> (pass: <span className="text-purple-400/80 font-mono">admin123</span>).
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
