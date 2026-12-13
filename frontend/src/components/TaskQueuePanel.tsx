import { useState } from 'react';
import {
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  Sparkles,
  Check,
} from 'lucide-react';
import type {
  Room,
  CleaningTask,
  GuestRequest,
} from '../types/housekeeping';

interface TaskQueuePanelProps {
  rooms: Room[];
  tasks: CleaningTask[];
  needsReviewRequests: GuestRequest[];
  onAssignCleaner: (taskId: number, cleanerName: string) => Promise<void>;
  onCompleteTask: (taskId: number) => Promise<void>;
  onResolveRequest: (
    requestId: number,
    parsedTask: string,
    parsedNote: string
  ) => Promise<void>;
}

export default function TaskQueuePanel({
  rooms,
  tasks,
  needsReviewRequests,
  onAssignCleaner,
  onCompleteTask,
  onResolveRequest,
}: TaskQueuePanelProps) {
  const [cleanerDrafts, setCleanerDrafts] = useState<Record<number, string>>({});
  const [reviewTaskDrafts, setReviewTaskDrafts] = useState<Record<number, string>>({});
  const [reviewNoteDrafts, setReviewNoteDrafts] = useState<Record<number, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const roomMap = new Map(rooms.map((r) => [r.id, r.room_number]));
  const openTasks = tasks.filter((t) => t.status !== 'COMPLETED');

  const handleAssign = async (taskId: number) => {
    const cleaner = cleanerDrafts[taskId]?.trim();
    if (!cleaner) return;
    setBusyKey(`assign-${taskId}`);
    try {
      await onAssignCleaner(taskId, cleaner);
      setCleanerDrafts((prev) => ({ ...prev, [taskId]: '' }));
    } finally {
      setBusyKey(null);
    }
  };

  const handleComplete = async (taskId: number) => {
    setBusyKey(`done-${taskId}`);
    try {
      await onCompleteTask(taskId);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolve = async (requestId: number) => {
    const taskText = reviewTaskDrafts[requestId]?.trim() || '';
    const noteText = reviewNoteDrafts[requestId]?.trim() || '';
    if (!taskText && !noteText) return;
    setBusyKey(`resolve-${requestId}`);
    try {
      await onResolveRequest(requestId, taskText, noteText);
      setReviewTaskDrafts((prev) => ({ ...prev, [requestId]: '' }));
      setReviewNoteDrafts((prev) => ({ ...prev, [requestId]: '' }));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Manual Review Queue (only shown when unclear/failed AI requests exist) */}
      {needsReviewRequests.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="flex items-center gap-2 text-amber-900 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <h2 className="text-sm font-bold">
              Needs Staff Review ({needsReviewRequests.length})
            </h2>
          </div>

          <div className="space-y-3">
            {needsReviewRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-white border border-amber-200/80 p-3.5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    Room {roomMap.get(req.room_id) || req.room_id}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium">
                    AI fallback
                  </span>
                </div>

                <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 italic">
                  "{req.raw_message}"
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={reviewTaskDrafts[req.id] || ''}
                    onChange={(e) =>
                      setReviewTaskDrafts((prev) => ({
                        ...prev,
                        [req.id]: e.target.value,
                      }))
                    }
                    placeholder="Actionable task (optional)"
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={reviewNoteDrafts[req.id] || ''}
                    onChange={(e) =>
                      setReviewNoteDrafts((prev) => ({
                        ...prev,
                        [req.id]: e.target.value,
                      }))
                    }
                    placeholder="Staff note (optional)"
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <button
                  type="button"
                  disabled={
                    busyKey === `resolve-${req.id}` ||
                    (!reviewTaskDrafts[req.id]?.trim() &&
                      !reviewNoteDrafts[req.id]?.trim())
                  }
                  onClick={() => handleResolve(req.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40 transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve & Create Task
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Cleaning & Request Tasks */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900">
            Active Tasks ({openTasks.length})
          </h2>
          <span className="text-xs text-slate-400">
            Completing checkout clean marks room Ready
          </span>
        </div>

        {openTasks.length === 0 ? (
          <div className="py-8 text-center">
            <Sparkles className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">All caught up</p>
            <p className="text-xs text-slate-400 mt-0.5">
              No pending housekeeping tasks right now.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {openTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-xl border border-slate-200/80 p-3.5 hover:border-slate-300 transition space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        Room {roomMap.get(task.room_id) || task.room_id}
                      </span>
                      <span className="text-[11px] font-semibold text-indigo-600">
                        {task.task_type === 'CHECKOUT_CLEANING'
                          ? 'Checkout Clean'
                          : 'Guest Request'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1.5">
                      {task.description}
                    </p>
                    {task.note && (
                      <p className="text-xs text-amber-800 bg-amber-50 rounded-md px-2 py-1 mt-1">
                        Note: {task.note}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyKey === `done-${task.id}`}
                    onClick={() => handleComplete(task.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Done
                  </button>
                </div>

                {/* Cleaner Assignment Row */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  {task.assigned_cleaner ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <strong className="text-slate-800">{task.assigned_cleaner}</strong>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">No cleaner assigned</span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={cleanerDrafts[task.id] || ''}
                      onChange={(e) =>
                        setCleanerDrafts((prev) => ({
                          ...prev,
                          [task.id]: e.target.value,
                        }))
                      }
                      placeholder={task.assigned_cleaner ? 'Reassign...' : 'Assign cleaner'}
                      className="w-28 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                    />
                    <button
                      type="button"
                      disabled={!cleanerDrafts[task.id]?.trim() || busyKey === `assign-${task.id}`}
                      onClick={() => handleAssign(task.id)}
                      className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}