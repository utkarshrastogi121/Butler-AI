import { useState } from 'react';
import { X, Sparkles, Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { Room, GuestRequest } from '../types/housekeeping';

interface GuestRequestModalProps {
  isOpen: boolean;
  rooms: Room[];
  onClose: () => void;
  onSubmit: (roomNumber: string, rawMessage: string) => Promise<GuestRequest>;
}

const SAMPLE_PROMPTS = [
  'Can I have extra towels, and please skip cleaning today.',
  'Need two more pillows and fresh coffee pods please.',
  'asdfghjkl ???',
];

export default function GuestRequestModal({
  isOpen,
  rooms,
  onClose,
  onSubmit,
}: GuestRequestModalProps) {
  const [roomNumber, setRoomNumber] = useState(rooms[0]?.room_number || '101');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GuestRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setMessage('');
    setResult(null);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const created = await onSubmit(roomNumber, message.trim());
      setResult(created);
      setMessage('');
    } catch {
      setError('Could not submit request. Please check your backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={handleClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                New Guest Request
              </h2>
              <p className="text-xs text-slate-500">
                Gemini AI extracts tasks & housekeeping notes automatically
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Room Number
            </label>
            <select
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.room_number}>
                  Room {r.room_number} — {r.room_type} ({r.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Guest Message
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder='e.g., "Can I have extra towels, and please skip cleaning today."'
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 resize-none"
            />

            {/* Quick Sample Pills */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setMessage(sample)}
                  className="text-[11px] bg-slate-100 hover:bg-slate-200/80 text-slate-600 px-2.5 py-1 rounded-full transition truncate max-w-full"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {result && (
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                result.review_status === 'NEEDS_REVIEW'
                  ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                  : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
              }`}
            >
              {result.review_status === 'NEEDS_REVIEW' ? (
                <>
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Flagged for Staff Review
                  </div>
                  <p className="text-amber-800/90">
                    Original message preserved in the review queue ({result.error_reason}).
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Parsed & Added to Housekeeping Queue
                  </div>
                  {result.parsed_task && (
                    <p>
                      <span className="font-semibold">Task:</span> {result.parsed_task}
                    </p>
                  )}
                  {result.parsed_note && (
                    <p>
                      <span className="font-semibold">Note:</span> {result.parsed_note}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting || !message.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Parsing with AI...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}