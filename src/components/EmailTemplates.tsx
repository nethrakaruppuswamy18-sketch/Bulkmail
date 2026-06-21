import React, { useState, useEffect } from 'react';
import { Sparkles, Save, Edit3, Trash2, Plus, Eye, Code, X, RefreshCw, FileText, FileCode } from 'lucide-react';
import { EmailTemplate } from '../types.js';

interface EmailTemplatesProps {
  token: string;
  onTemplatesUpdate: (templates: EmailTemplate[]) => void;
  initialTemplates: EmailTemplate[];
}

export default function EmailTemplates({ token, onTemplatesUpdate, initialTemplates }: EmailTemplatesProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>(initialTemplates);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  
  // Custom template form
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isNewFormOpen, setIsNewFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');

  const fetchTemplates = async () => {
    try {
      const res = await fetch('/api/mail/templates', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json();
        setTemplates(list);
        onTemplatesUpdate(list);
      }
    } catch (err) {
      console.error('Error fetching templates', err);
    }
  };

  const handleEditClick = (template: EmailTemplate) => {
    setEditingTemplateId(template.id);
    setName(template.name);
    setSubject(template.subject);
    setBody(template.body);
    setIsNewFormOpen(true);
    setTab('edit');
  };

  const handleCreateNewClick = () => {
    setEditingTemplateId(null);
    setName('');
    setSubject('');
    setBody('<h2>Hello {{name}}!</h2>\n<p>Your beautiful email template is ready for dispatching.</p>');
    setIsNewFormOpen(true);
    setTab('edit');
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template layout?')) return;
    try {
      const res = await fetch(`/api/mail/templates/${templateId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        fetchTemplates();
      }
    } catch (err) {
      console.error('Failed to delet template', err);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !subject || !body) {
      setError('Please populate all template layout properties.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const url = editingTemplateId
        ? `/api/mail/templates/${editingTemplateId}`
        : '/api/mail/templates';
      const method = editingTemplateId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, subject, body }),
      });

      if (!res.ok) {
        const info = await res.json();
        throw new Error(info.error || 'Could not serialize template layout save data');
      }

      setIsNewFormOpen(false);
      fetchTemplates();
    } catch (err: any) {
      setError(err.message || 'Connecting to templates gateway failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-purple-500/10">
        <div>
          <h2 className="text-3xl font-bold text-white font-display">
            Mailing Templates
          </h2>
          <p className="text-gray-400 mt-1 text-sm">
            Create reusable HTML email compositions and layouts with custom merge tokens.
          </p>
        </div>

        <button
          onClick={handleCreateNewClick}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-lg shadow-purple-950/40 inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Create Preset Template
        </button>
      </div>

      {/* Grid listing existing presets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {templates.map((tpl) => (
          <div key={tpl.id} className="glass-card rounded-2xl p-5 border border-purple-500/10 hover:border-purple-500/20 transition-all flex flex-col justify-between h-[190px]">
            <div className="space-y-2 min-w-0">
              <div className="flex justify-between items-start">
                <span className="text-[10px] font-mono text-purple-400 uppercase tracking-widest font-bold">
                  Preset ID: #{tpl.id}
                </span>

                <div className="flex gap-1">
                  <button
                    onClick={() => handleEditClick(tpl)}
                    className="p-1.5 bg-purple-950/40 hover:bg-purple-900/30 text-purple-400 rounded-lg border border-purple-500/10 transition-all cursor-pointer"
                    title="Edit Preset"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    className="p-1.5 bg-rose-950/40 hover:bg-rose-900/30 text-rose-400 rounded-lg border border-rose-500/10 transition-all cursor-pointer"
                    title="Delete Preset"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h4 className="text-white font-bold text-base font-display truncate">
                {tpl.name}
              </h4>
              <p className="text-xs text-gray-400 truncate">
                Subject: <span className="font-medium text-gray-300 font-mono">{tpl.subject}</span>
              </p>
            </div>

            <div className="pt-4 border-t border-purple-500/10 flex justify-between items-center text-[10px] text-gray-500 font-mono">
              <span>Variables helper: {"{{name}}"}, {"{{email}}"}</span>
              <button
                onClick={() => handleEditClick(tpl)}
                className="text-purple-400 hover:text-purple-300 font-semibold cursor-pointer"
              >
                Inspect HTML layout &rarr;
              </button>
            </div>
          </div>
        ))}
      </div>

      {templates.length === 0 && (
        <div className="text-center py-16 border border-dashed border-purple-500/10 rounded-2xl bg-purple-950/5">
          <FileText className="w-12 h-12 text-gray-600 mx-auto opacity-30 mb-3" />
          <p className="text-sm text-gray-400">No template presets created yet.</p>
        </div>
      )}

      {/* Slide-over Form Container overlay for editing/creating templates */}
      {isNewFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-3xl glass-card rounded-2xl p-6 border border-purple-500/20 max-h-[90vh] flex flex-col shadow-2xl overflow-hidden relative">
            <div className="flex justify-between items-start pb-4 border-b border-purple-500/10">
              <h3 className="text-lg font-bold font-display text-white">
                {editingTemplateId ? 'Modify Preset Layout' : 'Compile Preset Layout'}
              </h3>
              <button
                onClick={() => setIsNewFormOpen(false)}
                className="p-1.5 bg-purple-950/40 border border-purple-500/10 rounded hover:bg-purple-900/40 text-gray-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="my-3 p-3 rounded-lg bg-red-950/40 border border-red-500/25 text-red-300 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveTemplate} className="flex-1 overflow-y-auto pr-1 py-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    Template Display Name (Internal)
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl glass-input"
                    placeholder="Onboarding Welcome Email, Weekly Newsletter..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    Default Subject Line Template
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl glass-input"
                    placeholder="Welcome to our universe! ✨"
                    required
                  />
                </div>
              </div>

              {/* Editor rich body configuration */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider">
                    Template Layout Body (HTML Content)
                  </label>

                  <div className="flex rounded-lg bg-purple-950/40 p-0.5 border border-purple-500/10">
                    <button
                      type="button"
                      onClick={() => setTab('edit')}
                      className={`flex items-center gap-1 px-3 py-1 text-xs rounded-md font-medium transition-all ${
                        tab === 'edit' ? 'bg-purple-600 text-white' : 'text-gray-400'
                      }`}
                    >
                      <Code className="w-3 h-3" />
                      HTML Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('preview')}
                      className={`flex items-center gap-1 px-3 py-1 text-xs rounded-md font-medium transition-all ${
                        tab === 'preview' ? 'bg-purple-600 text-white' : 'text-gray-400'
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      Visual Preview
                    </button>
                  </div>
                </div>

                {tab === 'edit' ? (
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={12}
                    className="w-full px-4 py-3 rounded-xl font-mono text-xs glass-input text-white"
                    placeholder="<h1>Hi there, {{name}}!</h1>"
                    required
                  />
                ) : (
                  <div className="w-full h-[250px] p-4 bg-white/5 border border-purple-500/15 rounded-xl overflow-y-auto">
                    <div
                      className="prose prose-invert text-sm max-w-none text-gray-200"
                      dangerouslySetInnerHTML={{ __html: body || '<p class="text-gray-500 font-mono italic text-center">Empty template layout body</p>' }}
                    />
                  </div>
                )}
              </div>

              {/* Form buttons */}
              <div className="pt-4 border-t border-purple-500/10 flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-mono">
                  You can bind dynamic variables like {"{{name}}"} inside templates.
                </span>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsNewFormOpen(false)}
                    className="px-4 py-2 bg-purple-950/40 border border-purple-500/10 text-gray-300 hover:text-white rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{editingTemplateId ? 'Update Layout' : 'Save Layout'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
