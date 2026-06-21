import React, { useState, useEffect } from 'react';
import { Search, RotateCcw, Eye, Trash2, ChevronLeft, ChevronRight, CheckCircle2, AlertTriangle, Clock, X, RefreshCw, RefreshCw as LoopIcon } from 'lucide-react';
import { Campaign, RecipientStatus } from '../types.js';

interface EmailHistoryProps {
  token: string;
}

export default function EmailHistory({ token }: EmailHistoryProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Page controllers
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retryingCampaignId, setRetryingCampaignId] = useState('');

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const url = `/api/mail/history?q=${encodeURIComponent(search)}&status=${statusFilter}&page=${currentPage}&limit=6`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCampaigns(data.campaigns || []);
        setTotalPages(data.metadata.totalPages);
        setTotalItems(data.metadata.totalItems);
      }
    } catch (err) {
      console.error('Failed to query campaign records', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [currentPage, statusFilter, token]);

  // Handle manual Search submissions
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchHistory();
  };

  // Run bulk failed retries
  const handleRetryFailed = async (campaignId: string) => {
    setRetryingCampaignId(campaignId);
    try {
      const res = await fetch('/api/mail/retry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ campaignId }),
      });

      if (res.ok) {
        // Redraw lists
        fetchHistory();
        // If modal is currently expanded, refresh its data reference!
        if (selectedCampaign && selectedCampaign.id === campaignId) {
          const campRes = await fetch(`/api/mail/campaign/${campaignId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (campRes.ok) {
            setSelectedCampaign(await campRes.json());
          }
        }
      }
    } catch (err) {
      console.error('Retry execution failed', err);
    } finally {
      setRetryingCampaignId('');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2 border-b border-purple-500/10">
        <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Campaign Logs History
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            Query individual recipients verification logs and retry failed dispatch sequences.
          </p>
        </div>
        <button
          onClick={fetchHistory}
          className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 font-mono"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Update Lists
        </button>
      </div>

      {/* Querying Filter Controls Header */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-purple-950/10 p-4 rounded-2xl border border-purple-500/10">
        <div className="md:col-span-2 relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl glass-input"
            placeholder="Search campaigns by subject keywords..."
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-sm rounded-xl glass-input cursor-pointer"
          >
            <option value="">Filter Dispatch Status</option>
            <option value="completed">Completed</option>
            <option value="sending">Sending</option>
            <option value="scheduled">Scheduled</option>
            <option value="pending">Pending</option>
            <option value="failed">Aborted / Failed</option>
          </select>
        </div>

        <div>
          <button
            type="submit"
            className="w-full h-full py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer"
          >
            Query index
          </button>
        </div>
      </form>

      {/* Campaign Logs Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-xs text-gray-400 font-mono">Reassembling log indexes...</p>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-purple-500/10 rounded-2xl bg-purple-950/5">
          <X className="w-12 h-12 text-gray-600 mx-auto opacity-30 mb-3" />
          <p className="text-sm text-gray-400">No campaigns match these query selectors.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {campaigns.map((camp) => {
              const successAmt = camp.successfulDeliveries;
              const failedAmt = camp.failedDeliveries;
              const hasFails = failedAmt > 0 && camp.status !== 'sending';

              return (
                <div key={camp.id} className="glass-card rounded-2xl p-5 border border-purple-500/10 hover:border-purple-500/15 transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        camp.status === 'completed' ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20' :
                        camp.status === 'sending' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 animate-pulse' :
                        camp.status === 'scheduled' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                        'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {camp.status}
                      </span>
                      <span className="text-[10px] font-mono text-gray-500">
                        UID: #{camp.id}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(camp.timestamp).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                      {camp.scheduledFor && (
                        <span className="bg-purple-950 text-[10px] text-purple-400 px-2 py-0.5 border border-purple-500/10 rounded-full">
                          Scheduled: {new Date(camp.scheduledFor).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      )}
                    </div>

                    <h4 className="font-semibold text-white text-base truncate font-display">
                      {camp.subject}
                    </h4>

                    {/* Counts indicator */}
                    <div className="flex gap-4 text-xs font-mono">
                      <span className="text-gray-400">Total: <b className="text-white">{camp.totalRecipients}</b></span>
                      <span className="text-teal-400">Delivered: <b>{successAmt}</b></span>
                      <span className="text-rose-400">Bounced: <b>{failedAmt}</b></span>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
                    {hasFails && (
                      <button
                        onClick={() => handleRetryFailed(camp.id)}
                        disabled={retryingCampaignId === camp.id}
                        className="px-3.5 py-2 hover:bg-rose-950/20 text-rose-400 border border-rose-500/20 hover:border-rose-500/40 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {retryingCampaignId === camp.id ? (
                          <>
                            <LoopIcon className="w-3.5 h-3.5 animate-spin" />
                            <span>Resuming...</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retry failing</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      onClick={() => setSelectedCampaign(camp)}
                      className="px-3.5 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/10 hover:border-purple-500/30 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Recipients
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls Section */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center bg-purple-950/10 px-5 py-4 rounded-xl border border-purple-500/10 font-mono text-xs">
              <span className="text-gray-400">
                Found {totalItems} executions Index {currentPage} of {totalPages}
              </span>

              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 bg-purple-950/40 border border-purple-500/10 rounded hover:bg-purple-900/30 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4 text-white" />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 bg-purple-950/40 border border-purple-500/10 rounded hover:bg-purple-900/30 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detailed Recipients verification Modal overlay */}
      {selectedCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl glass-card rounded-2xl p-6 border border-purple-500/20 max-h-[85vh] flex flex-col shadow-2xl relative">
            {/* Modal header */}
            <div className="flex justify-between items-start pb-4 border-b border-purple-500/10">
              <div>
                <span className="text-[10px] font-mono bg-purple-950 text-purple-400 px-2 py-0.5 rounded border border-purple-800/20">
                  REF: {selectedCampaign.id}
                </span>
                <h3 className="text-lg font-bold font-display text-white mt-1">
                  Recipient Dispatch Analytics
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Subject: <strong className="text-white">{selectedCampaign.subject}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedCampaign(null)}
                className="p-1.5 bg-purple-950/40 border border-purple-500/10 rounded hover:bg-purple-900/30 text-gray-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Campaign Metrics Recap */}
            <div className="grid grid-cols-3 gap-3 py-4 border-b border-purple-500/10 text-center text-xs font-mono">
              <div className="bg-purple-950/15 border border-purple-500/10 p-2.5 rounded-xl">
                <span className="text-gray-400 block text-[10px]">TOTAL DISPATCH</span>
                <span className="text-base font-bold text-white">{selectedCampaign.totalRecipients}</span>
              </div>
              <div className="bg-teal-950/15 border border-teal-500/10 p-2.5 rounded-xl">
                <span className="text-teal-400 block text-[10px]">DELIVERY SUCCESS</span>
                <span className="text-base font-bold text-white">{selectedCampaign.successfulDeliveries}</span>
              </div>
              <div className="bg-rose-950/15 border border-rose-500/10 p-2.5 rounded-xl">
                <span className="text-rose-400 block text-[10px]">DELIEVRY FAILS</span>
                <span className="text-base font-bold text-white">{selectedCampaign.failedDeliveries}</span>
              </div>
            </div>

            {/* Recipients Scrollable Detail List */}
            <div className="flex-1 overflow-y-auto py-4 space-y-2">
              <h4 className="text-xs font-bold text-gray-300 uppercase tracking-widest pl-1 mb-2">
                Verification Details ({selectedCampaign.recipients.length} item logs)
              </h4>

              {selectedCampaign.recipients.map((recip, index) => {
                const isSent = recip.status === 'success';
                const isPending = recip.status === 'pending';

                return (
                  <div
                    key={index}
                    className="p-3 bg-purple-950/10 border border-purple-500/10 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 "
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-mono font-bold text-gray-200">{recip.email}</p>
                      {recip.error && (
                        <p className="text-[10px] text-rose-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                          <span>Err: {recip.error}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center font-mono">
                      {recip.sentAt && (
                        <span className="text-[9px] text-gray-500">
                          {new Date(recip.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                        </span>
                      )}

                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        isSent ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20' :
                        isPending ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20' :
                        'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {recip.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal footer with Campaign-level actions */}
            <div className="pt-4 border-t border-purple-500/10 flex justify-between items-center mt-auto">
              <div className="text-xs text-gray-400 font-mono">
                Status: <strong className="text-purple-400 uppercase">{selectedCampaign.status}</strong>
              </div>

              <div className="flex gap-2">
                {selectedCampaign.failedDeliveries > 0 && selectedCampaign.status !== 'sending' && (
                  <button
                    onClick={() => handleRetryFailed(selectedCampaign.id)}
                    disabled={retryingCampaignId === selectedCampaign.id}
                    className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry all {selectedCampaign.failedDeliveries} failures</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedCampaign(null)}
                  className="px-4 py-2 bg-purple-950/40 border border-purple-500/10 text-gray-300 hover:text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close panel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
