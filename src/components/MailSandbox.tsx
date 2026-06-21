import React, { useState, useEffect } from 'react';
import { Mail, Tablet, Smartphone, Monitor, Trash2, X, RefreshCw, Eye, Code, Inbox, ArrowDown, ChevronRight, CheckCircle } from 'lucide-react';
import { SandboxEmail } from '../types.js';

interface MailSandboxProps {
  token: string;
}

export default function MailSandbox({ token }: MailSandboxProps) {
  const [emails, setEmails] = useState<SandboxEmail[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<SandboxEmail | null>(null);
  const [previewMode, setPreviewMode] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');
  const [viewTab, setViewTab] = useState<'visual' | 'code'>('visual');
  const [loading, setLoading] = useState(true);

  const fetchSandbox = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mail/sandbox', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json();
        setEmails(list || []);
        // Automatically select the newest email if available
        if (list.length > 0 && !selectedEmail) {
          setSelectedEmail(list[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching sandbox inbox email data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSandbox();

    // Small polling interval during bulk sends to catch new incoming sandbox emails!
    const interval = setInterval(() => {
      fetchSandbox();
    }, 4000);

    return () => clearInterval(interval);
  }, [token]);

  const handleClearSandbox = async () => {
    if (!confirm('Are you sure you want to clear the sandbox inbox?')) return;
    try {
      const res = await fetch('/api/mail/sandbox', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setEmails([]);
        setSelectedEmail(null);
      }
    } catch (err) {
      console.error('Failed to empty sandbox testing records', err);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-purple-500/10">
         <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Sandbox Inbox
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            View test emails and verify layout responsiveness in different preview viewport options.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchSandbox}
            className="p-2 border border-purple-500/15 hover:bg-purple-950/40 text-purple-400 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer font-sans"
            title="Refresh Inbox"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          {emails.length > 0 && (
            <button
              onClick={handleClearSandbox}
              className="p-2 border border-rose-500/15 hover:bg-rose-950/40 text-rose-400 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer font-sans"
              title="Clear Inbox"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Empty sandbox
            </button>
          )}
        </div>
      </div>

      {emails.length === 0 ? (
        <div className="text-center py-24 glass-card rounded-2xl border border-dashed border-purple-500/10 bg-purple-950/5 max-w-2xl mx-auto">
          <Inbox className="w-16 h-16 text-purple-400/40 mx-auto mb-4 animate-bounce-slow" />
          <h3 className="text-lg font-bold font-display text-white">Your Sandbox is Empty</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto mt-2 leading-relaxed">
            When you send a campaign in local sandbox mode, emails will instantly appear here as fully-rendered visual copies!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Inbox panel left (List columns) */}
          <div className="lg:col-span-5 glass-card rounded-2xl p-4 overflow-hidden flex flex-col max-h-[640px] border border-purple-500/10">
            <h3 className="text-xs font-semibold text-gray-300 uppercase tracking-widest px-1 pb-3 border-b border-purple-500/10 mb-2 flex items-center justify-between">
              <span>Inbox ({emails.length} items)</span>
              <span className="flex items-center gap-1 text-[10px] text-teal-400 font-bold lowercase normal-case flex items-center">
                <CheckCircle className="w-3 h-3" />
                Live Inbox Sandbox
              </span>
            </h3>

            <div className="overflow-y-auto space-y-2 pr-1 flex-1">
              {emails.map((mail) => {
                const isSelected = selectedEmail?.id === mail.id;
                return (
                  <div
                    key={mail.id}
                    onClick={() => setSelectedEmail(mail)}
                    className={`p-3.5 rounded-xl border transition-all text-left cursor-pointer flex gap-3 relative ${
                      isSelected
                        ? 'border-purple-500 bg-purple-950/30'
                        : 'border-purple-500/5 bg-purple-950/5 hover:bg-purple-950/15 hover:border-purple-500/10'
                    }`}
                  >
                    <div className="p-2 bg-purple-500/15 rounded-xl text-purple-400 shrink-0 self-start">
                      <Mail className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex justify-between items-center text-[10px] font-mono text-gray-400">
                        <span className="font-bold text-gray-300 truncate max-w-[120px]">{mail.recipient}</span>
                        <span>{new Date(mail.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                      </div>
                      <h4 className="font-semibold text-white text-xs truncate">
                        {mail.subject}
                      </h4>
                    </div>

                    <ChevronRight className={`w-4 h-4 self-center text-gray-500 transition-transform ${isSelected ? 'translate-x-0.5 text-purple-400' : ''}`} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Render panel right */}
          <div className="lg:col-span-7 space-y-4">
            {selectedEmail ? (
              <div className="glass-card rounded-2xl p-6 border border-purple-500/10 flex flex-col h-[640px]">
                {/* Header of selected letter */}
                <div className="pb-4 border-b border-purple-500/10 space-y-2">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="space-y-1 font-mono text-xs">
                      <p className="text-gray-400">
                        To: <strong className="text-purple-400">{selectedEmail.recipient}</strong>
                      </p>
                      <p className="text-gray-500 text-[10px]">
                        Date: {new Date(selectedEmail.sentAt).toLocaleString()}
                      </p>
                    </div>

                    {/* Viewport resizing sliders */}
                    {viewTab === 'visual' && (
                      <div className="flex rounded-lg bg-purple-950 p-0.5 border border-purple-500/15">
                        <button
                          onClick={() => setPreviewMode('mobile')}
                          className={`p-1.5 rounded transition-all ${
                            previewMode === 'mobile' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'
                          }`}
                          title="Mobile check 375px"
                        >
                          <Smartphone className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPreviewMode('tablet')}
                          className={`p-1.5 rounded transition-all ${
                            previewMode === 'tablet' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'
                          }`}
                          title="Tablet check 768px"
                        >
                          <Tablet className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPreviewMode('desktop')}
                          className={`p-1.5 rounded transition-all ${
                            previewMode === 'desktop' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'
                          }`}
                          title="Full Desktop view"
                        >
                          <Monitor className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-white font-display">
                    {selectedEmail.subject}
                  </h3>

                  {/* Format Tabs code vs visual rendering */}
                  <div className="flex gap-2 text-xs">
                    <button
                      onClick={() => setViewTab('visual')}
                      className={`px-3 py-1 bg-purple-950 rounded-lg flex items-center gap-1.5 font-medium border ${
                        viewTab === 'visual' ? 'border-purple-500/40 text-purple-400 bg-purple-900/10' : 'border-transparent text-gray-400'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      HTML Live Render
                    </button>
                    <button
                      onClick={() => setViewTab('code')}
                      className={`px-3 py-1 bg-purple-950 rounded-lg flex items-center gap-1.5 font-medium border ${
                        viewTab === 'code' ? 'border-purple-500/40 text-purple-400 bg-purple-900/10' : 'border-transparent text-gray-400'
                      }`}
                    >
                      <Code className="w-3.5 h-3.5" />
                      View Source Code
                    </button>
                  </div>
                </div>

                {/* Email visual device representation sandbox container */}
                <div className="flex-1 bg-black/40 rounded-xl p-4 overflow-hidden flex justify-center items-center relative">
                  <div
                    className={`h-full w-full bg-white text-gray-800 rounded-lg overflow-y-auto transition-all duration-300 shadow-xl ${
                      previewMode === 'mobile'
                        ? 'max-w-[375px] border-x-[8px] border-t-[12px] border-b-[20px] border-gray-900 rounded-[2rem]'
                        : previewMode === 'tablet'
                        ? 'max-w-[768px] border-[12px] border-gray-900 rounded-[1.5rem]'
                        : 'w-full border border-gray-500/10'
                    }`}
                  >
                    {viewTab === 'visual' ? (
                      <div className="p-4 min-h-full">
                        <div
                          className="prose text-sm"
                          dangerouslySetInnerHTML={{ __html: selectedEmail.body }}
                        />
                      </div>
                    ) : (
                      <pre className="p-4 font-mono text-xs text-purple-300 bg-[#0c061a] min-h-full overflow-x-auto whitespace-pre-wrap select-all">
                        {selectedEmail.body}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            ) : (
                <div className="glass-card rounded-2xl p-6 border border-purple-500/10 flex justify-center items-center h-[640px] text-center text-gray-500 font-mono italic">
                  Select an intercepted email to reveal live interactive previews.
                </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
