import type { FilterTab } from '../hooks/useHousekeeping';

interface StatusFilterBarProps {
  activeFilter: FilterTab;
  counts: Record<FilterTab, number>;
  onSelect: (tab: FilterTab) => void;
}

export default function StatusFilterBar({
  activeFilter,
  counts,
  onSelect,
}: StatusFilterBarProps) {
  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'ALL', label: `All (${counts.ALL})` },
    { key: 'READY', label: `Ready (${counts.READY})` },
    { key: 'OCCUPIED', label: `Occupied (${counts.OCCUPIED})` },
    { key: 'DIRTY', label: `Dirty (${counts.DIRTY})` },
  ];

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6">
      {tabs.map((tab) => {
        const isActive = activeFilter === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelect(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              isActive
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200/90 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}