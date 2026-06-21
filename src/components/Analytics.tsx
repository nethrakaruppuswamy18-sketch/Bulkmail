import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Sparkles, CheckCircle2, Percent, Users, AlertOctagon, RefreshCw } from 'lucide-react';
import { AnalyticsStats, TimelineDataPoint } from '../types.js';

interface AnalyticsProps {
  token: string;
}

export default function Analytics({ token }: AnalyticsProps) {
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [timeline, setTimeline] = useState<TimelineDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeBarIndex, setActiveBarIndex] = useState<number | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mail/analytics', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setTimeline(data.timeline || []);
      }
    } catch (err) {
      console.error('Failed to query campaign stats timeline', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [token]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-xs text-gray-400 font-mono">Synthesizing network telemetry...</p>
      </div>
    );
  }

  // Calculate coordinates for custom SVG bar charts!
  const maxVolume = Math.max(...timeline.map((t) => t.sent || 10), 50);
  const chartHeight = 220;
  const chartWidth = 580;
  const colWidth = 50;
  const colSpacing = 30;

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex justify-between items-center pb-2 border-b border-purple-500/10">
        <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Analytics & Reports
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            Operational dashboard compiling SMTP delivery rates and temporal volume metrics.
          </p>
        </div>
        <button
          onClick={fetchAnalytics}
          className="p-2 border border-purple-500/20 bg-purple-950/20 rounded-xl text-xs hover:bg-purple-950/40 transition-all cursor-pointer text-purple-400 flex items-center gap-1.5 font-mono"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Update Metrics
        </button>
      </div>

      {/* Numerical metric blocks row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <div className="glass-card rounded-2xl p-5 border border-purple-500/10 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-gray-400 block">Dispatch Campaigns</span>
            <span className="text-2xl font-bold font-mono text-white text-display">{stats?.totalCampaigns ?? 0}</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-purple-500/10 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-teal-500/10 text-teal-400 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-gray-400 block">Clean Deliveries</span>
            <span className="text-2xl font-bold font-mono text-teal-400 text-display">{stats?.successfulDeliveries ?? 0}</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-purple-500/10 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 shrink-0">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-gray-400 block">Blocked Recipients</span>
            <span className="text-2xl font-bold font-mono text-rose-400 text-display">{stats?.failedDeliveries ?? 0}</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-purple-500/10 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400 shrink-0">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-gray-400 block">Email Delivery Rate</span>
            <span className="text-2xl font-bold font-mono text-blue-400 text-display">{stats?.successPercentage ?? 100}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Interactive SVG histogram bar chart */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-purple-400" />
                Mailing Volumes (7-Day Period)
              </h3>
              <p className="text-xs text-gray-400">Hover over active data plots to view individual load metrics.</p>
            </div>
            <span className="text-[10px] font-mono text-purple-400 flex items-center gap-1 bg-purple-950/40 px-2 py-0.5 rounded border border-purple-800/10">
              <TrendingUp className="w-3.5 h-3.5" />
              Campaign Load Telemetry
            </span>
          </div>

          {/* Interactive SVG Rendering */}
          <div className="relative pt-6 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight + 40}`}
              className="w-full h-full min-w-[500px]"
            >
              {/* Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const y = chartHeight * ratio;
                const value = Math.round(maxVolume * (1 - ratio));
                return (
                  <g key={i} className="text-[10px] font-mono fill-gray-600">
                    <line
                      x1="40"
                      y1={y}
                      x2={chartWidth}
                      y2={y}
                      stroke="rgba(255,255,255,0.04)"
                      strokeWidth="1"
                    />
                    <text x="5" y={y + 3} textAnchor="start">
                      {value}
                    </text>
                  </g>
                );
              })}

              <g transform="translate(45, 0)">
                {timeline.map((point, index) => {
                  const x = index * (colWidth + colSpacing);
                  const totalHeight = (point.sent / maxVolume) * chartHeight;
                  const successHeight = (point.success / maxVolume) * chartHeight;
                  const failedHeight = (point.failed / maxVolume) * chartHeight;

                  const totalY = chartHeight - totalHeight;
                  const successY = chartHeight - successHeight;
                  const failedY = chartHeight - failedHeight;

                  const isHovered = activeBarIndex === index;

                  return (
                    <g
                      key={index}
                      className="cursor-pointer group"
                      onMouseEnter={() => setActiveBarIndex(index)}
                      onMouseLeave={() => setActiveBarIndex(null)}
                    >
                      {/* Interactive Transparent overlay to ease hovering */}
                      <rect
                        x={x - 10}
                        y="0"
                        width={colWidth + 20}
                        height={chartHeight + 40}
                        fill="transparent"
                      />

                      {/* Total Volume column */}
                      <rect
                        x={x}
                        y={totalY}
                        width={colWidth}
                        height={totalHeight}
                        rx="6"
                        fill="rgba(139, 92, 246, 0.15)"
                        className="transition-all duration-300"
                        stroke={isHovered ? 'rgba(139, 92, 246, 0.8)' : 'rgba(139, 92, 246, 0.3)'}
                        strokeWidth="1.5"
                      />

                      {/* Successful Deliveries core column */}
                      <rect
                        x={x + 4}
                        y={successY}
                        width={colWidth - 8}
                        height={Math.max(successHeight, 2)}
                        rx="4"
                        fill="url(#tealBarGradient)"
                        className="transition-all duration-300 group-hover:brightness-110"
                      />

                      {/* Failed Deliveries top-stack marker caps */}
                      {point.failed > 0 && (
                        <rect
                          x={x + 12}
                          y={failedY}
                          width={colWidth - 24}
                          height={Math.max(failedHeight, 2)}
                          rx="2"
                          fill="url(#roseBarGradient)"
                          className="transition-all duration-300"
                        />
                      )}

                      {/* Horizontal Day Label */}
                      <text
                        x={x + colWidth / 2}
                        y={chartHeight + 20}
                        textAnchor="middle"
                        className={`text-[10px] font-mono transition-colors duration-200 fill-gray-400 group-hover:fill-purple-400`}
                      >
                        {point.date}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Chart Gradients and Filters Definition */}
              <defs>
                <linearGradient id="tealBarGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#0891b2" />
                </linearGradient>
                <linearGradient id="roseBarGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#e11d48" stopOpacity="0.4" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Interactive Tooltip feedback area of hovered column element */}
          <div className="p-4 rounded-xl bg-purple-950/25 border border-purple-500/10 min-h-[70px] flex items-center justify-center text-center">
            {activeBarIndex !== null ? (
              <div className="grid grid-cols-3 gap-8 w-full max-w-sm mx-auto text-xs font-mono">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">Dispatched total</span>
                  <span className="text-sm font-bold text-white">{timeline[activeBarIndex].sent}</span>
                </div>
                <div>
                  <span className="text-teal-400 block text-[10px] uppercase">Delivered</span>
                  <span className="text-sm font-bold text-white">{timeline[activeBarIndex].success}</span>
                </div>
                <div>
                  <span className="text-rose-400 block text-[10px] uppercase">Bounced</span>
                  <span className="text-sm font-bold text-white">{timeline[activeBarIndex].failed}</span>
                </div>
              </div>
            ) : (
                <p className="text-xs text-gray-500 font-mono italic">
                  Hover over any column metric node to reveal fine logs.
                </p>
            )}
          </div>
        </div>

        {/* Right Column: Performance Index report card */}
        <div className="glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div className="space-y-6">
            <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-400" />
              Efficiency Index
            </h3>

            {/* Circular Gauge Meter */}
            <div className="flex flex-col items-center justify-center py-6">
              <div className="relative w-36 h-36">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="72"
                    cy="72"
                    r="60"
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="10"
                    fill="transparent"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r="60"
                    stroke="url(#radialGradient)"
                    strokeWidth="10"
                    fill="transparent"
                    strokeDasharray="377"
                    strokeDashoffset={377 - (377 * (stats?.successPercentage ?? 100)) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-1000 ease-in-out"
                  />
                </svg>
                {/* Embedded details */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                  <span className="text-3xl font-mono font-bold text-white">{stats?.successPercentage ?? 100}%</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mt-1">SMTP Delivery</span>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-purple-500/10">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400 font-medium">Bounces / Firewall Blocks:</span>
                <span className="font-mono font-bold text-rose-400">{stats?.failedDeliveries ?? 0}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400 font-medium">Successful Deliveries:</span>
                <span className="font-mono font-bold text-teal-400">{stats?.successfulDeliveries ?? 0}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400 font-medium">Active campaigns metrics:</span>
                <span className="font-mono font-bold text-purple-400">{timeline.length} Daily indices</span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-purple-500/10 mt-6 lg:mt-0 text-center text-[10px] font-mono text-gray-500">
            Performance analytics calculates based on cumulative outbox data dumps.
          </div>
        </div>
      </div>
    </div>
  );
}
