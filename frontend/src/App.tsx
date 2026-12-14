import { useState } from 'react';
import { AlertCircle, Hotel } from 'lucide-react';
import { useHousekeeping } from './hooks/useHousekeeping';
import type { RoomStatus } from './types/housekeeping';
import Navbar from './components/Navbar';
import StatusFilterBar from './components/StatusFilterBar';
import RoomCard from './components/RoomCard';
import RoomDetailDrawer from './components/RoomDetailDrawer';
import GuestRequestModal from './components/GuestRequestModal';
import TaskQueuePanel from './components/TaskQueuePanel';

const STATUS_GROUPS: { status: RoomStatus; title: string; dot: string }[] = [
  { status: 'DIRTY', title: 'Dirty — Needs Cleaning', dot: 'bg-amber-500' },
  { status: 'OCCUPIED', title: 'Occupied', dot: 'bg-sky-500' },
  { status: 'READY', title: 'Ready for Check-In', dot: 'bg-emerald-500' },
];

export default function App() {
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const hk = useHousekeeping();

  const visibleGroups =
    hk.activeFilter === 'ALL'
      ? STATUS_GROUPS
      : STATUS_GROUPS.filter((g) => g.status === hk.activeFilter);

  return (
    <div className="min-h-screen bg-slate-50/80 text-slate-900">
      <Navbar
        loading={hk.loading}
        onRefresh={() => hk.refresh(hk.selectedRoom?.id)}
        onOpenRequestModal={() => setIsRequestModalOpen(true)}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {hk.error && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{hk.error}</span>
          </div>
        )}

        <StatusFilterBar
          activeFilter={hk.activeFilter}
          counts={hk.counts}
          onSelect={hk.setActiveFilter}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-8">
            {hk.loading && hk.rooms.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-40 rounded-2xl bg-white border border-slate-200/70 animate-pulse"
                  />
                ))}
              </div>
            ) : hk.filteredRooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Hotel className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">
                  No {hk.activeFilter.toLowerCase()} rooms right now
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Switch filters above or update a room’s status to see it here.
                </p>
              </div>
            ) : (
              visibleGroups.map((group) => {
                const groupRooms = hk.filteredRooms.filter(
                  (r) => r.status === group.status
                );
                if (groupRooms.length === 0) return null;

                return (
                  <section key={group.status}>
                    <div className="flex items-center gap-2 mb-3.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${group.dot}`} />
                      <h2 className="text-sm font-bold text-slate-800">
                        {group.title}
                      </h2>
                      <span className="text-xs font-semibold text-slate-400">
                        ({groupRooms.length})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {groupRooms.map((room) => (
                        <RoomCard
                          key={room.id}
                          room={room}
                          openTaskCount={hk.openTaskCountByRoom[room.id] || 0}
                          onSelect={hk.selectRoom}
                          onCheckout={hk.handleCheckout}
                          isBusy={hk.busyRoomId === room.id}
                        />
                      ))}
                    </div>
                  </section>
                );
              })
            )}
          </div>

          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <TaskQueuePanel
              rooms={hk.rooms}
              tasks={hk.tasks}
              needsReviewRequests={hk.needsReviewRequests}
              onAssignCleaner={hk.handleAssignCleaner}
              onCompleteTask={hk.handleCompleteTask}
              onResolveRequest={hk.handleResolveRequest}
            />
          </div>
        </div>
      </main>

      <RoomDetailDrawer
        room={hk.selectedRoom}
        onClose={() => hk.setSelectedRoom(null)}
        onCheckin={hk.handleCheckin}
        onCheckout={hk.handleCheckout}
        onAssignCleaner={hk.handleAssignCleaner}
        onCompleteTask={hk.handleCompleteTask}
      />

      <GuestRequestModal
        isOpen={isRequestModalOpen}
        rooms={hk.rooms}
        onClose={() => setIsRequestModalOpen(false)}
        onSubmit={hk.handleCreateRequest}
      />

      {hk.toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {hk.toast}
        </div>
      )}
    </div>
  );
}