import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useHousekeeping } from './hooks/useHousekeeping';
import Navbar from './components/Navbar';
import StatusFilterBar from './components/StatusFilterBar';
import RoomCard from './components/RoomCard';
import RoomDetailDrawer from './components/RoomDetailDrawer';
import GuestRequestModal from './components/GuestRequestModal';
import TaskQueuePanel from './components/TaskQueuePanel';

export default function App() {
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const hk = useHousekeeping();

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
          <div className="lg:col-span-7 xl:col-span-8">
            {hk.loading && hk.rooms.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-40 rounded-2xl bg-white border border-slate-200/70 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {hk.filteredRooms.map((room) => (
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
        onStatusChange={hk.handleStatusChange}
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