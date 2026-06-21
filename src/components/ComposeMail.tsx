import React, { useState, useEffect, useRef } from 'react';
import { Mail, Upload, FileText, Send, Calendar, Sparkles, Loader2, PlayCircle, Eye, Code, FileCode, Check, AlertCircle, X, Trash2, List } from 'lucide-react';
import { EmailTemplate } from '../types.js';

interface ComposeMailProps {
  token: string;
  onNavigate: (tab: string) => void;
  templates: EmailTemplate[];
}

export default function ComposeMail({ token, onNavigate, templates }: ComposeMailProps) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('<h1>Hello there!</h1><p>Welcome to our update loop.</p>');
  const [recipientInput, setRecipientInput] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  
  // Rich text formatting state / Edit perspective tabs
  const [editorTab, setEditorTab] = useState<'edit' | 'preview'>('edit');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Send feedback states
  const [sendingState, setSendingState] = useState<'idle' | 'sending' | 'success' | 'failed'>('idle');
  const [sendingProgress, setSendingProgress] = useState(0);
  const [successCount, setSuccessCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [currentCampaignId, setCurrentCampaignId] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  // Handle template selection
  const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelectedTemplateId(id);
    if (id) {
      const template = templates.find((t) => t.id === id);
      if (template) {
        setSubject(template.subject);
        setBody(template.body);
      }
    }
  };

  // Add recipient items from string
  const processRecipientString = (text: string) => {
    // Splits by space, comma, newline, semicolon
    const items = text.split(/[\s,;\n]+/);
    const valid: string[] = [];
    items.forEach((item) => {
      const clean = item.trim().toLowerCase();
      if (clean && !recipients.includes(clean)) {
        valid.push(clean);
      }
    });
    if (valid.length > 0) {
      setRecipients((prev) => [...prev, ...valid]);
    }
  };

  const handleRecipientInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      processRecipientString(recipientInput);
      setRecipientInput('');
    }
  };

  // Parse CSV File Imports
  const parseCSVFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      // Extract emails using a strong regex match from the entire CSV dump file!
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const matches = text.match(emailRegex) || [];
      const uniques = Array.from(new Set(matches.map((m) => m.toLowerCase())));

      const added: string[] = [];
      uniques.forEach((email) => {
        if (!recipients.includes(email)) {
          added.push(email);
        }
      });

      if (added.length > 0) {
        setRecipients((prev) => [...prev, ...added]);
      }
    };
    reader.readAsText(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
        parseCSVFile(file);
      }
    }
  };

  const handleFileChoose = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      parseCSVFile(e.target.files[0]);
    }
  };

  // Rich Text Custom Helper Action buttons (e.g. bold, italics etc)
  const applyTextMarkup = (openTag: string, closeTag: string) => {
    const textarea = document.getElementById('body-editor') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = text.substring(0, start) + openTag + selected + closeTag + text.substring(end);

    setBody(replacement);

    // Refocus & select text
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    }, 50);
  };

  const clearRecipients = () => {
    setRecipients([]);
  };

  const removeRecipient = (index: number) => {
    setRecipients((prev) => prev.filter((_, i) => i !== index));
  };

  // Dispatch campaign submission handler
  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Process any lingering items in input buffer
    if (recipientInput.trim()) {
      processRecipientString(recipientInput);
      setRecipientInput('');
    }

    // Client-side validations
    const finalRecipients = recipients.length > 0 ? recipients : [];
    if (recipientInput.trim() && finalRecipients.length === 0) {
      const cleanLeftover = recipientInput.trim().toLowerCase();
      finalRecipients.push(cleanLeftover);
    }

    if (!subject.trim()) {
      setFeedbackError('Subject lines are required to execute bulk mail sequences.');
      return;
    }

    if (!body.trim()) {
      setFeedbackError('Empty newsletter bodies cannot be processed.');
      return;
    }

    if (finalRecipients.length === 0) {
      setFeedbackError('Please specify at least 1 recipient email address.');
      return;
    }

    setFeedbackError('');
    setSendingState('sending');
    setSendingProgress(0);
    setSuccessCount(0);
    setFailedCount(0);

    try {
      const payload = {
        subject,
        body,
        recipients: finalRecipients,
        scheduledFor: isScheduled && scheduledDate ? scheduledDate : undefined,
        templateId: selectedTemplateId || undefined,
      };

      const response = await fetch('/api/mail/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Pipeline initialisation failed');
      }

      setCurrentCampaignId(data.campaignId);

      if (data.scheduled) {
        setSendingState('success');
        // Clear compose form state
        setSubject('');
        setBody('<p></p>');
        setRecipients([]);
      } else {
        // Start live progress polling metrics
        pollCampaignProgress(data.campaignId);
      }
    } catch (err: any) {
      setSendingState('idle');
      setFeedbackError(err.message || 'Connecting to gateway failed');
    }
  };

  // Poll progress live from database campaign record
  const pollCampaignProgress = (campId: string) => {
    let attempts = 0;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/mail/campaign/${campId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const campaign = await res.json();
          setSuccessCount(campaign.successfulDeliveries);
          setFailedCount(campaign.failedDeliveries);

          const processed = campaign.successfulDeliveries + campaign.failedDeliveries;
          const percentage = Math.min(Math.round((processed / campaign.totalRecipients) * 100), 100);
          setSendingProgress(percentage);

          if (campaign.status === 'completed' || percentage === 100) {
            clearInterval(interval);
            setSendingState('success');
            // Clear inputs
            setSubject('');
            setBody('<h1>Hello there!</h1><p>Welcome to our update loop.</p>');
            setRecipients([]);
          }
        }
      } catch (err) {
        attempts++;
        if (attempts > 5) {
          clearInterval(interval);
          setSendingState('failed');
          setFeedbackError('Polling active connection lost');
        }
      }
    }, 1500);
  };

  return (
    <div className="space-y-8 animate-fade-in relative">
      <div className="flex justify-between items-center pb-2 border-b border-purple-500/10">
        <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Compose Campaign
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            Draft robust rich-text campaigns and dispatch to segmented recipient lists.
          </p>
        </div>
      </div>

      {feedbackError && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-sm flex gap-3 items-center animate-fade-in">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="font-medium text-red-200">{feedbackError}</p>
        </div>
      )}

      <form onSubmit={handleSendCampaign} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core drafts column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-2xl p-6 space-y-5">
            {/* Subject input */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
                  Campaign Subject Line
                </label>
                {/* Seed presets */}
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <select
                    value={selectedTemplateId}
                    onChange={handleTemplateChange}
                    className="bg-purple-950/40 border border-purple-500/20 rounded-lg text-xs py-1 px-2.5 text-gray-300 focus:outline-none focus:border-purple-500"
                  >
                    <option value="">Load Preset Template</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm glass-input text-white"
                placeholder="Product update v2.4 and system metrics analysis..."
                required
              />
            </div>

            {/* Newsletter draft with formatting toolbox */}
            <div>
              <div className="flex justify-between items-start mb-2">
                <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
                  Newsletter Content Body (HTML Format)
                </label>

                {/* Perspective tabs */}
                <div className="flex rounded-lg bg-purple-950/40 p-0.5 border border-purple-500/10">
                  <button
                    type="button"
                    onClick={() => setEditorTab('edit')}
                    className={`flex items-center gap-1 px-3 py-1 text-xs rounded-md font-medium transition-all ${
                      editorTab === 'edit' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Code className="w-3 h-3" />
                    Source (HTML)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`flex items-center gap-1 px-3 py-1 text-xs rounded-md font-medium transition-all ${
                      editorTab === 'preview' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    Live Render
                  </button>
                </div>
              </div>

              {editorTab === 'edit' ? (
                <div className="space-y-2">
                  {/* Custom Rich toolbox */}
                  <div className="flex flex-wrap gap-1 p-1.5 rounded-t-xl bg-purple-950/45 border-t border-x border-purple-500/10 text-gray-400">
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<b>', '</b>')}
                      className="px-2.5 py-1 text-xs font-bold rounded hover:bg-purple-800/20 hover:text-white"
                      title="Bold text"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<i>', '</i>')}
                      className="px-2.5 py-1 text-xs italic rounded hover:bg-purple-800/20 hover:text-white"
                      title="Italic text"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<h2>', '</h2>')}
                      className="px-2.5 py-1 text-xs rounded hover:bg-purple-800/20 hover:text-white"
                      title="Header size large"
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<p>', '</p>')}
                      className="px-2.5 py-1 text-xs rounded hover:bg-purple-800/20 hover:text-white"
                      title="New Paragraph"
                    >
                      P
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<ul>\n  <li>', '</li>\n</ul>')}
                      className="px-2.5 py-1 text-xs rounded hover:bg-purple-800/20 hover:text-white flex items-center"
                      title="Bulleted List"
                    >
                      <List className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<a href="https://example.com" target="_blank">', '</a>')}
                      className="px-2 py-1 text-xs rounded hover:bg-purple-800/20 hover:text-white text-purple-400 underline"
                      title="Insert Hyperlink"
                    >
                      Link
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTextMarkup('<strong>', '</strong>')}
                      className="px-2 py-1 text-xs rounded hover:bg-purple-800/20 hover:text-white border border-purple-500/10"
                      title="Var placeholders"
                    >
                      Strong
                    </button>
                  </div>
                  <textarea
                    id="body-editor"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={12}
                    className="w-full px-4 py-3 rounded-b-xl font-mono text-xs glass-input text-white focus:ring-0 focus:border-purple-500 border-t-0"
                    placeholder="<h2>Write customized HTML body...</h2>"
                    required
                  />
                </div>
              ) : (
                <div className="w-full h-[310px] p-4 bg-white/5 border border-purple-500/15 rounded-xl overflow-y-auto">
                  <div
                    className="prose prose-invert text-sm max-w-none text-gray-200"
                    dangerouslySetInnerHTML={{ __html: body || '<p class="text-gray-500 font-mono text-center">No template body supplied</p>' }}
                  />
                </div>
              )}
            </div>

            {/* Campaign dispatch scheduler block */}
            <div className="pt-4 border-t border-purple-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isScheduled}
                  onChange={(e) => setIsScheduled(e.target.checked)}
                  className="w-4 h-4 text-purple-600 bg-purple-950 border-purple-500/30 rounded focus:ring-purple-500"
                />
                <span className="text-sm font-medium text-gray-300">Schedule dispatch queue for later</span>
              </label>

              {isScheduled && (
                <div className="flex items-center gap-2 animate-fade-in">
                  <Calendar className="w-4 h-4 text-purple-400" />
                  <input
                    type="datetime-local"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required={isScheduled}
                    className="bg-purple-950/45 border border-purple-500/20 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recipients control right-panel */}
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-2">
                Recipient Import Hub
              </h3>
              <p className="text-xs text-gray-400">
                Segment mail lists directly with a drag-and-drop CSV parser or compile addresses manually with tag selectors.
              </p>
            </div>

            {/* Manually input address builder */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-400">Add Addresses Manual</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={recipientInput}
                  onChange={(e) => setRecipientInput(e.target.value)}
                  onKeyDown={handleRecipientInputKeyDown}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input text-white"
                  placeholder="user@link.com, another@link.com"
                />
                <button
                  type="button"
                  onClick={() => {
                    processRecipientString(recipientInput);
                    setRecipientInput('');
                  }}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-medium cursor-pointer transition-all shrink-0"
                >
                  Append
                </button>
              </div>
              <span className="text-[10px] text-gray-500 block">
                Type an address and press Comma (,) or Enter to append.
              </span>
            </div>

            {/* CSV Drop and upload zone */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-purple-400 bg-purple-950/30'
                  : 'border-purple-500/20 bg-purple-950/10 hover:border-purple-500/40 hover:bg-purple-950/15'
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChoose}
                accept=".csv,.txt"
                className="hidden"
              />
              <Upload className="w-8 h-8 text-purple-400 mx-auto mb-2 animate-pulse-slow" />
              <p className="text-xs font-semibold text-white">Import Mailing CSV File</p>
              <p className="text-[10px] text-gray-500 mt-1">Drag and drop .CSV/TXT or click to upload</p>
            </div>

            {/* Selected segment metrics */}
            {recipients.length > 0 && (
              <div className="space-y-3.5 pt-4 border-t border-purple-500/10">
                <div className="flex justify-between items-center text-xs font-medium">
                  <span className="text-gray-400">Segment Recipients:</span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-purple-500/10 text-purple-400 font-mono font-bold text-[11px]">
                      {recipients.length} Accounts
                    </span>
                    <button
                      type="button"
                      onClick={clearRecipients}
                      className="text-rose-400 hover:text-rose-300 transition-all p-1"
                      title="Remove all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Scrolled container with visible tags */}
                <div className="max-h-36 overflow-y-auto p-1 bg-black/20 rounded-xl space-y-1">
                  {recipients.map((email, idx) => (
                    <div key={idx} className="flex justify-between items-center text-[10px] bg-purple-950/30 border border-purple-950 text-gray-300 px-2 py-1 rounded-lg">
                      <span className="truncate max-w-[140px] font-mono">{email}</span>
                      <button
                        type="button"
                        onClick={() => removeRecipient(idx)}
                        className="text-gray-500 hover:text-white transition-all shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action send submit button */}
            <button
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold font-display shadow-lg shadow-purple-950/40 flex justify-center items-center gap-2 cursor-pointer transition-all duration-300"
            >
              {isScheduled ? (
                <>
                  <Calendar className="w-4 h-4 animate-pulse-slow" />
                  <span>Program Campaign Dispatch</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 rotate-12" />
                  <span>Execute Bulk Outflow</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Progress Monitor overlay popup modal during active dispatch runs! */}
      {sendingState !== 'idle' && sendingState !== 'failed' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg glass-card rounded-2xl p-8 border border-purple-500/20 shadow-2xl">
            <div className="text-center space-y-4">
              <div className="mx-auto w-12 h-12 bg-purple-500/10 rounded-full flex items-center justify-center">
                {sendingState === 'sending' ? (
                  <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
                ) : (
                  <Check className="w-6 h-6 text-teal-400 animate-bounce" />
                )}
              </div>

              <div>
                <h3 className="text-xl font-bold font-display text-white">
                  {sendingState === 'sending' ? 'Bulk Dispatch In Progress' : 'Campaign Run Complete!'}
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  {sendingState === 'sending'
                    ? 'Disbursing batch payloads through SMTP security gate...'
                    : isScheduled
                    ? 'Your campaign has been stored in Scheduler catalog pending temporal check'
                    : 'All payloads compiled and distributed successfully.'}
                </p>
              </div>

              {!isScheduled && (
                <div className="space-y-2 py-4">
                  <div className="flex justify-between items-center text-xs font-mono text-gray-400">
                    <span>Progress completed:</span>
                    <span className="font-bold text-white">{sendingProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-purple-950 overflow-hidden border border-purple-800/10">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-blue-400 rounded-full transition-all duration-300"
                      style={{ width: `${sendingProgress}%` }}
                    ></div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 text-left">
                    <div className="bg-teal-950/20 border border-teal-500/10 rounded-xl p-3 text-center">
                      <span className="block text-[10px] text-teal-400 font-bold uppercase tracking-wider font-display">Succeeded</span>
                      <span className="text-xl font-bold text-white font-mono">{successCount}</span>
                    </div>
                    <div className="bg-rose-950/20 border border-rose-500/10 rounded-xl p-3 text-center">
                      <span className="block text-[10px] text-rose-400 font-bold uppercase tracking-wider font-display">Blocked / Failed</span>
                      <span className="text-xl font-bold text-white font-mono">{failedCount}</span>
                    </div>
                  </div>
                </div>
              )}

              {sendingState === 'success' && (
                <div className="pt-4 flex justify-center gap-3">
                  <button
                    onClick={() => {
                      setSendingState('idle');
                      onNavigate('History');
                    }}
                    className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow"
                  >
                    All campaigns history
                  </button>
                  <button
                    onClick={() => setSendingState('idle')}
                    className="px-5 py-2.5 bg-purple-950/40 border border-purple-500/20 text-gray-300 hover:text-white hover:bg-purple-950/60 text-xs font-semibold rounded-xl transition-all cursor-pointer"
                  >
                    Compose new email
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
