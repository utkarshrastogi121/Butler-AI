import { User, LogOut, ChevronRight, Sparkles, Clock } from 'lucide-react';
import type { Room, RoomStatus } from '../types/housekeeping';

interface RoomCardProps {
  room: Room;
  openTaskCount: number;
  onSelect: (room: Room) => void;
  onCheckout: (room: Room) => void;
  isBusy: boolean;
}

const STATUS_STYLES: Record<
  RoomStatus,
  { badge: string; dot: string; border: string; label: string }
> = {
  READY: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
    border: 'hover:border-emerald-300',
    label: 'Ready',
  },
  OCCUPIED: {
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    dot: 'bg-sky-500',
    border: 'hover:border-sky-300',
    label: 'Occupied',
  },
  DIRTY: {
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    dot: 'bg-amber-500',
    border: 'hover:border-amber-300',
    label: 'Dirty',
  },
};

export default function RoomCard({
  room,
  openTaskCount,
  onSelect,
  onCheckout,
  isBusy,
}: RoomCardProps) {
  const style = STATUS_STYLES[room.status];

  return (
    <div
      onClick={() => onSelect(room)}
      className={`group relative bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs transition-all duration-150 cursor-pointer flex flex-col justify-between ${style.border} hover:shadow-md`}
    >
      {/* Top Row: Room Number & Status Pill */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {room.room_number}
            </span>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              {room.room_type}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {style.label}
          </span>
        </div>

        {/* Middle Info: Guest Name or Open Tasks */}
        <div className="mt-4 min-h-[24px] flex items-center justify-between text-xs text-slate-600">
          {room.status === 'OCCUPIED' && room.guest_name ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 truncate">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{room.guest_name}</span>
            </span>
          ) : room.status === 'READY' ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700/80">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Available for check-in
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              Needs cleaning
            </span>
          )}

          {openTaskCount > 0 && (
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shrink-0">
              {openTaskCount} {openTaskCount === 1 ? 'task' : 'tasks'}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
        {room.status === 'OCCUPIED' ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={(e) => {
              e.stopPropagation();
              onCheckout(room);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            Check Out
          </button>
        ) : (
          <span className="text-xs font-medium text-slate-400 group-hover:text-slate-600 transition">
            Manage room
          </span>
        )}

        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition" />
      </div>
    </div>
  );
}