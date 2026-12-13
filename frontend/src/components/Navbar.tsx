import { Hotel, Plus, RefreshCw } from 'lucide-react';

interface NavbarProps {
  loading: boolean;
  onRefresh: () => void;
  onOpenRequestModal: () => void;
}

export default function Navbar({
  loading,
  onRefresh,
  onOpenRequestModal,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
            <Hotel className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-none">
              Butler AI
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
              Housekeeping Operations Board
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh board"
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onOpenRequestModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 active:scale-[0.99] transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Guest Request</span>
          </button>
        </div>
      </div>
    </header>
  );
}