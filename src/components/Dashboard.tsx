import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2, AlertTriangle, Play, RefreshCw, BarChart3, Clock, ArrowRight, ExternalLink } from 'lucide-react';
import { AnalyticsStats, Campaign } from '../types.js';

interface DashboardProps {
  token: string;
  onNavigate: (tab: string) => void;
}

export default function Dashboard({ token, onNavigate }: DashboardProps) {
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      // Fetch stats
      const statsRes = await fetch('/api/mail/analytics', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (statsRes.ok) {
        const data = await statsRes.json();
        setStats(data.stats);
      }

      // Fetch recent campaigns (page=1, limit=4 to populate recent list)
      const histRes = await fetch('/api/mail/history?page=1&limit=4', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (histRes.ok) {
        const histData = await histRes.json();
        setRecentCampaigns(histData.campaigns || []);
      }
    } catch (err: any) {
      setError('Could not query campaign telemetry data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Set up rapid polling during active "sending" states to make metrics update live!
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 4000);

    return () => clearInterval(interval);
  }, [token]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-400 text-sm font-sans">Syncing statistics...</p>
      </div>
    );
  }

  const successRate = stats?.successPercentage ?? 0;
  const strokeDashoffset = 251.2 - (251.2 * successRate) / 100;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Upper Welcome Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Dashboard
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            Performance reports and email campaign execution logs.
          </p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-purple-400 hover:text-purple-300 border border-purple-500/20 px-4 py-2.5 rounded-xl bg-purple-950/20 hover:bg-purple-950/40 transition-all cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Stats
        </button>
      </div>

      {/* Main KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-card rounded-2xl p-6 glass-card-hover relative overflow-hidden group">
          <div className="absolute right-0 bottom-0 translate-x-2 translate-y-3 opacity-[0.03] group-hover:scale-110 transition-all duration-300">
            <Mail className="w-32 h-32 text-white" />
          </div>
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider font-display">Total Emails Sent</span>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400">
              <Mail className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-white mt-4 font-mono font-display">
            {stats?.totalSent.toLocaleString() ?? '0'}
          </p>
          <span className="text-xs text-purple-400 mt-1 block">All-time delivered</span>
        </div>

        <div className="glass-card rounded-2xl p-6 glass-card-hover relative overflow-hidden group">
          <div className="absolute right-0 bottom-0 translate-x-2 translate-y-3 opacity-[0.03] group-hover:scale-110 transition-all duration-300">
            <CheckCircle2 className="w-32 h-32 text-white" />
          </div>
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider font-display">Deliveries Succeeded</span>
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-teal-400 mt-4 font-mono font-display">
            {stats?.successfulDeliveries.toLocaleString() ?? '0'}
          </p>
          <span className="text-xs text-teal-400 mt-1 block">Delivered successfully</span>
        </div>

        <div className="glass-card rounded-2xl p-6 glass-card-hover relative overflow-hidden group">
          <div className="absolute right-0 bottom-0 translate-x-2 translate-y-3 opacity-[0.03] group-hover:scale-110 transition-all duration-300">
            <AlertTriangle className="w-32 h-32 text-white" />
          </div>
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider font-display">Deliveries Failed</span>
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-rose-400 mt-4 font-mono font-display">
            {stats?.failedDeliveries.toLocaleString() ?? '0'}
          </p>
          <span className="text-xs text-rose-400 mt-1 block">Bounced or failed emails</span>
        </div>

        <div className="glass-card rounded-2xl p-6 glass-card-hover flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider font-display block">Total Campaigns</span>
            <p className="text-3xl font-bold text-blue-400 font-mono font-display">
              {stats?.totalCampaigns ?? '0'}
            </p>
            <span className="text-xs text-blue-400 block">Total campaigns executed</span>
          </div>

          {/* Graphical circular visualizer */}
          <div className="relative w-20 h-20 shrink-0">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="32"
                stroke="rgba(255,255,255,0.05)"
                strokeWidth="6"
                fill="transparent"
              />
              <circle
                cx="40"
                cy="40"
                r="32"
                stroke="url(#successGradient)"
                strokeWidth="6"
                fill="transparent"
                strokeDasharray="201"
                strokeDashoffset={201 - (201 * successRate) / 100}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-in-out"
              />
              <defs>
                <linearGradient id="successGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center font-mono text-sm font-bold text-white leading-none">
              <span>{successRate}%</span>
              <span className="text-[8px] uppercase tracking-tighter text-gray-400 mt-0.5">Success</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Campaigns Listing */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-purple-400" />
              Recent Outbound Activity
            </h3>
            <button
              onClick={() => onNavigate('History')}
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer transition-all"
            >
              All campaigns Tracker
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentCampaigns.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-purple-500/10 bg-purple-950/5">
              <Mail className="w-12 h-12 text-gray-500 mx-auto opacity-30 mb-3" />
              <p className="text-sm text-gray-400">No campaigns sent yet</p>
              <button
                onClick={() => onNavigate('Compose')}
                className="mt-4 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-lg text-sm transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <Play className="w-3.5 h-3.5" />
                Trigger campaign
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {recentCampaigns.map((camp) => {
                const total = camp.totalRecipients || 1;
                const processed = camp.successfulDeliveries + camp.failedDeliveries;
                const percent = Math.min(Math.round((processed / total) * 100), 100);

                return (
                  <div key={camp.id} className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/10 hover:border-purple-500/20 transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="space-y-1.5 min-w-0 max-w-md">
                      <div className="flex gap-2 items-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          camp.status === 'completed' ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20' :
                          camp.status === 'sending' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 animate-pulse' :
                          camp.status === 'scheduled' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                          'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          {camp.status}
                        </span>
                        <span className="text-[10px] font-mono text-gray-400">
                          {new Date(camp.timestamp).toLocaleDateString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      </div>
                      <h4 className="font-semibold text-white truncate text-sm">
                        {camp.subject}
                      </h4>
                      {/* Live visual progress meter */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[10px] font-mono text-gray-400">
                          <span>Sent: {camp.successfulDeliveries}/{total}</span>
                          <span>{percent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-purple-950 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${camp.status === 'sending' ? 'bg-gradient-to-r from-blue-500 to-purple-500 animate-pulse' : 'bg-gradient-to-r from-teal-500 to-teal-400'}`}
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0 md:self-center">
                      <button
                        onClick={() => onNavigate('History')}
                        className="p-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded-lg text-xs font-mono border border-purple-500/10 cursor-pointer flex items-center gap-1.5 transition-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Inspect logs
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Launchpad Action Center */}
        <div className="glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold font-display text-white flex items-center gap-2 mb-4">
              <Play className="w-5 h-5 text-blue-400" />
              Dispatch Launchpad
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-6">
              Create campaigns utilizing rich layout structures. Import email addresses with a CSV file.
            </p>

            <div className="space-y-3">
              <button
                onClick={() => onNavigate('Compose')}
                className="w-full text-left p-3.5 rounded-xl border border-purple-500/10 hover:border-purple-500/30 hover:bg-purple-950/20 transition-all font-display group flex justify-between items-center cursor-pointer"
              >
                <div>
                  <p className="font-semibold text-white text-sm">Compose Campaign</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">Rich layouts + custom lists</p>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-all" />
              </button>

              <button
                onClick={() => onNavigate('Templates')}
                className="w-full text-left p-3.5 rounded-xl border border-purple-500/10 hover:border-purple-500/30 hover:bg-purple-950/20 transition-all font-display group flex justify-between items-center cursor-pointer"
              >
                <div>
                  <p className="font-semibold text-white text-sm">Design Templates</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">Edit email presets layouts</p>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-all" />
              </button>

              <button
                onClick={() => onNavigate('Sandbox')}
                className="w-full text-left p-3.5 rounded-xl border border-purple-500/10 hover:border-purple-500/30 hover:bg-purple-950/20 transition-all font-display group flex justify-between items-center cursor-pointer"
              >
                <div>
                  <p className="font-semibold text-white text-sm">Preview Sandbox</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">Test campaigns locally before sending</p>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-all" />
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-purple-500/10 mt-6 md:mt-0 text-center text-[10px] text-gray-500 font-sans">
            Ready to dispatch
          </div>
        </div>
      </div>
    </div>
  );
}
