import { useState } from 'react';
import {
  X,
  CheckCircle2,
  UserCheck,
  Sparkles,
  MessageSquare,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import type { RoomDetail, RoomStatus } from '../types/housekeeping';

interface RoomDetailDrawerProps {
  room: RoomDetail | null;
  onClose: () => void;
  onStatusChange: (roomId: number, status: RoomStatus, guestName?: string) => Promise<void>;
  onCheckout: (roomId: number) => Promise<void>;
  onAssignCleaner: (taskId: number, cleanerName: string) => Promise<void>;
  onCompleteTask: (taskId: number) => Promise<void>;
}

const STATUS_OPTIONS: { value: RoomStatus; label: string }[] = [
  { value: 'READY', label: 'Ready' },
  { value: 'OCCUPIED', label: 'Occupied' },
  { value: 'DIRTY', label: 'Dirty' },
];

export default function RoomDetailDrawer({
  room,
  onClose,
  onStatusChange,
  onCheckout,
  onAssignCleaner,
  onCompleteTask,
}: RoomDetailDrawerProps) {
  const [cleanerInputs, setCleanerInputs] = useState<Record<number, string>>({});
  const [guestNameInput, setGuestNameInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!room) return null;

  const handleStatusSelect = async (newStatus: RoomStatus) => {
    setBusyId(`status-${newStatus}`);
    try {
      const name =
        newStatus === 'OCCUPIED'
          ? guestNameInput.trim() || room.guest_name || 'Walk-in Guest'
          : undefined;
      await onStatusChange(room.id, newStatus, name);
      setGuestNameInput('');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssign = async (taskId: number) => {
    const name = cleanerInputs[taskId]?.trim();
    if (!name) return;
    setBusyId(`assign-${taskId}`);
    try {
      await onAssignCleaner(taskId, name);
      setCleanerInputs((prev) => ({ ...prev, [taskId]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (taskId: number) => {
    setBusyId(`complete-${taskId}`);
    try {
      await onCompleteTask(taskId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">
                Room {room.room_number}
              </h2>
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                {room.room_type}
              </span>
            </div>
            {room.guest_name && (
              <p className="text-xs text-slate-500 mt-1">
                Current guest: <span className="font-semibold text-slate-700">{room.guest_name}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Room Status Control */}
          <section>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Room Status
            </label>
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
              {STATUS_OPTIONS.map((opt) => {
                const active = room.status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleStatusSelect(opt.value)}
                    className={`py-2 text-xs font-semibold rounded-lg transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {room.status !== 'OCCUPIED' ? (
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={guestNameInput}
                  onChange={(e) => setGuestNameInput(e.target.value)}
                  placeholder="Guest name for check-in..."
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleStatusSelect('OCCUPIED')}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 transition"
                >
                  Check In
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => onCheckout(room.id)}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Check Out Guest & Create Cleaning Task
              </button>
            )}
          </section>

          {/* Cleaning Tasks */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Housekeeping Tasks ({room.tasks.length})
              </h3>
            </div>

            {room.tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                No cleaning tasks for this room yet.
              </div>
            ) : (
              <div className="space-y-3">
                {room.tasks.map((task) => {
                  const isDone = task.status === 'COMPLETED';
                  return (
                    <div
                      key={task.id}
                      className={`rounded-xl border p-3.5 transition ${
                        isDone
                          ? 'bg-slate-50/70 border-slate-100 opacity-75'
                          : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                            {task.task_type === 'CHECKOUT_CLEANING'
                              ? 'Checkout Clean'
                              : 'Guest Request'}
                          </span>
                          <p
                            className={`text-sm font-medium mt-0.5 ${
                              isDone ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {task.description}
                          </p>
                          {task.note && (
                            <p className="text-xs text-amber-700 bg-amber-50 rounded-md px-2 py-1 mt-1.5">
                              Note: {task.note}
                            </p>
                          )}
                        </div>

                        {!isDone ? (
                          <button
                            type="button"
                            disabled={busyId === `complete-${task.id}`}
                            onClick={() => handleComplete(task.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 shrink-0">
                            <Sparkles className="w-3.5 h-3.5" />
                            Completed
                          </span>
                        )}
                      </div>

                      {/* Cleaner Assignment */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        {task.assigned_cleaner ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Assigned to <strong className="text-slate-900">{task.assigned_cleaner}</strong>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}

                        {!isDone && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={cleanerInputs[task.id] || ''}
                              onChange={(e) =>
                                setCleanerInputs((prev) => ({
                                  ...prev,
                                  [task.id]: e.target.value,
                                }))
                              }
                              placeholder={task.assigned_cleaner ? 'Reassign...' : 'Cleaner name'}
                              className="w-28 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                            />
                            <button
                              type="button"
                              disabled={!cleanerInputs[task.id]?.trim() || busyId === `assign-${task.id}`}
                              onClick={() => handleAssign(task.id)}
                              className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition"
                            >
                              Assign
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Guest Requests History for this Room */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Guest Messages ({room.guest_requests.length})
            </h3>

            {room.guest_requests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                No guest requests logged for Room {room.room_number}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {room.guest_requests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-start gap-2 text-slate-700">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <p className="italic">"{req.raw_message}"</p>
                    </div>
                    {req.review_status === 'NEEDS_REVIEW' ? (
                      <div className="flex items-center gap-1.5 text-amber-700 font-medium pt-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Needs manual review ({req.error_reason})
                      </div>
                    ) : (
                      <div className="pl-5 text-slate-600 space-y-0.5">
                        {req.parsed_task && (
                          <p>
                            <span className="font-semibold text-slate-800">Task:</span> {req.parsed_task}
                          </p>
                        )}
                        {req.parsed_note && (
                          <p>
                            <span className="font-semibold text-slate-800">Note:</span> {req.parsed_note}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}