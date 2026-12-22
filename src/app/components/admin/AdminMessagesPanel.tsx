import { useState } from 'react';
import {
  Mail,
  Phone,
  CheckCircle2,
  Trash2,
  Save,
  MessageSquare,
} from 'lucide-react';
import { WhatsAppIcon } from '../WhatsAppIcon';
import { sanitizeWhatsAppNumber } from '../../../lib/security';
import {
  adminCardClass,
  adminInputClass,
  PendingDelete,
  safeFormatDate,
} from './adminShared';

interface AdminMessagesPanelProps {
  messages: any[];
  onToggleRead: (id: string, nextRead: boolean) => Promise<void>;
  onSaveNote: (id: string, note: string) => Promise<void>;
  onRequestDelete: (item: PendingDelete) => void;
}

export function AdminMessagesPanel({
  messages,
  onToggleRead,
  onSaveNote,
  onRequestDelete,
}: AdminMessagesPanelProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const unreadCount = messages.filter((m) => !m.is_read).length;
  const visibleMessages = messages.filter((m) => {
    if (filter === 'unread') return !m.is_read;
    if (filter === 'read') return Boolean(m.is_read);
    return true;
  });

  const handleSaveNote = async (id: string, note: string) => {
    setSavingNoteId(id);
    try {
      await onSaveNote(id, note);
    } finally {
      setSavingNoteId(null);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Customer Messages
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Questions and inquiries sent from your Contact Us page ({unreadCount} unread)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${messages.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'read', label: `Answered (${messages.length - unreadCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as any)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filter === tab.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleMessages.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-2`}>
          <MessageSquare className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {filter === 'unread' ? 'No unread messages' : 'No customer messages yet'}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Messages submitted by visitors on the Contact page will show up here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleMessages.map((m) => {
            const cleanWa = m.phone ? sanitizeWhatsAppNumber(m.phone) : '';
            const waReplyUrl = cleanWa
              ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
                  `Hello ${m.name || ''}, thank you for contacting Lima Essential Variety Store regarding "${m.subject || 'your message'}". `
                )}`
              : null;
            const currentNote = noteDrafts[m.id] ?? (m.admin_reply_note || '');

            return (
              <div
                key={m.id}
                className={`${adminCardClass} p-5 sm:p-6 space-y-4 ${
                  !m.is_read ? 'border-l-4 border-l-primary' : 'opacity-90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary dark:text-blue-300 font-bold text-lg flex items-center justify-center shrink-0">
                      {String(m.name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-base text-slate-900 dark:text-white">
                          {m.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            m.is_read
                              ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                              : 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
                          }`}
                        >
                          {m.is_read ? 'Answered / Read' : 'New Message'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {m.email && (
                          <span className="inline-flex items-center gap-1 break-all">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            {m.email}
                          </span>
                        )}
                        {m.phone && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            {m.phone}
                          </span>
                        )}
                        {!m.email && !m.phone && (
                          <span className="text-slate-400">No email or phone left</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {safeFormatDate(m.created_at, 'MMM dd, yyyy · h:mm a')}
                  </span>
                </div>

                {m.subject && (
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Subject: {m.subject}
                  </p>
                )}

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line break-words">
                  {m.message}
                </div>

                {/* Quick Reply Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {waReplyUrl && (
                    <a
                      href={waReplyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100"
                    >
                      <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                      Reply on WhatsApp
                    </a>
                  )}
                  {m.email && (
                    <a
                      href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'Your inquiry at Lima Essential'}`)}`}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      Reply by Email
                    </a>
                  )}
                  {m.phone && (
                    <a
                      href={`tel:${m.phone}`}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      Call
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleRead(m.id, !m.is_read)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {m.is_read ? 'Mark Unread' : 'Mark as Read'}
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete message from ${m.name}`}
                    onClick={() =>
                      onRequestDelete({ kind: 'message', id: m.id, name: `message from ${m.name}` })
                    }
                    className="ml-auto min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>

                {/* Staff Note */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    aria-label={`Staff note for message from ${m.name}`}
                    value={currentNote}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    placeholder="Add an internal team note (e.g. Called customer, resolved)..."
                    className={adminInputClass}
                  />
                  <button
                    type="button"
                    disabled={savingNoteId === m.id}
                    onClick={() => handleSaveNote(m.id, currentNote)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 disabled:opacity-50 shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {savingNoteId === m.id ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
