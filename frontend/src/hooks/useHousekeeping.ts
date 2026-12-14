import { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  Room,
  RoomDetail,
  RoomStatus,
  CleaningTask,
  GuestRequest,
} from '../types/housekeeping';
import {
  fetchRooms,
  fetchRoomDetail,
  checkinRoom,
  checkoutRoom,
  fetchTasks,
  assignCleaner,
  completeTask,
  fetchGuestRequests,
  createGuestRequest,
  resolveGuestRequest,
} from '../api/housekeepingApi';

export type FilterTab = 'ALL' | RoomStatus;

export function useHousekeeping() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tasks, setTasks] = useState<CleaningTask[]>([]);
  const [needsReviewRequests, setNeedsReviewRequests] = useState<GuestRequest[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyRoomId, setBusyRoomId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const refresh = useCallback(async (keepSelectedRoomId?: number) => {
    setError(null);
    try {
      const [roomsData, tasksData, reviewData] = await Promise.all([
        fetchRooms(),
        fetchTasks(),
        fetchGuestRequests('NEEDS_REVIEW'),
      ]);
      setRooms(roomsData);
      setTasks(tasksData);
      setNeedsReviewRequests(reviewData);

      if (keepSelectedRoomId) {
        const updatedDetail = await fetchRoomDetail(keepSelectedRoomId);
        setSelectedRoom(updatedDetail);
      }
    } catch {
      setError('Unable to reach the FastAPI backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selectRoom = async (room: Room) => {
    try {
      const detail = await fetchRoomDetail(room.id);
      setSelectedRoom(detail);
    } catch {
      showToast('Failed to load room details');
    }
  };

  const handleCheckin = async (roomId: number, guestName: string) => {
    setBusyRoomId(roomId);
    try {
      await checkinRoom(roomId, guestName);
      await refresh(selectedRoom?.id === roomId ? roomId : undefined);
      showToast(`Checked in ${guestName}`);
    } catch {
      showToast('Check-in failed — room must be Ready');
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleCheckout = async (roomOrId: Room | number) => {
    const roomId = typeof roomOrId === 'number' ? roomOrId : roomOrId.id;
    setBusyRoomId(roomId);
    try {
      await checkoutRoom(roomId);
      await refresh(selectedRoom?.id === roomId ? roomId : undefined);
      showToast('Guest checked out — cleaning task created');
    } catch {
      showToast('Checkout failed — room must be Occupied');
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleAssignCleaner = async (taskId: number, cleanerName: string) => {
    await assignCleaner(taskId, cleanerName);
    await refresh(selectedRoom?.id);
    showToast(`Assigned to ${cleanerName}`);
  };

  const handleCompleteTask = async (taskId: number) => {
    await completeTask(taskId);
    await refresh(selectedRoom?.id);
    showToast('Task completed');
  };

  const handleCreateRequest = async (
    roomNumber: string,
    rawMessage: string
  ): Promise<GuestRequest> => {
    const created = await createGuestRequest({
      room_number: roomNumber,
      raw_message: rawMessage,
    });
    await refresh(selectedRoom?.id);
    return created;
  };

  const handleResolveRequest = async (
    requestId: number,
    parsedTask: string,
    parsedNote: string
  ) => {
    await resolveGuestRequest(requestId, {
      parsed_task: parsedTask || null,
      parsed_note: parsedNote || null,
      create_task: true,
    });
    await refresh(selectedRoom?.id);
    showToast('Request resolved and added to tasks');
  };

  const counts = useMemo(
    () => ({
      ALL: rooms.length,
      READY: rooms.filter((r) => r.status === 'READY').length,
      OCCUPIED: rooms.filter((r) => r.status === 'OCCUPIED').length,
      DIRTY: rooms.filter((r) => r.status === 'DIRTY').length,
    }),
    [rooms]
  );

  const filteredRooms = useMemo(
    () =>
      activeFilter === 'ALL'
        ? rooms
        : rooms.filter((r) => r.status === activeFilter),
    [rooms, activeFilter]
  );

  const openTaskCountByRoom = useMemo(
    () =>
      tasks.reduce<Record<number, number>>((acc, task) => {
        if (task.status !== 'COMPLETED') {
          acc[task.room_id] = (acc[task.room_id] || 0) + 1;
        }
        return acc;
      }, {}),
    [tasks]
  );

  return {
    rooms,
    filteredRooms,
    tasks,
    needsReviewRequests,
    selectedRoom,
    setSelectedRoom,
    activeFilter,
    setActiveFilter,
    counts,
    openTaskCountByRoom,
    loading,
    busyRoomId,
    error,
    toast,
    refresh,
    selectRoom,
    handleCheckin,
    handleCheckout,
    handleAssignCleaner,
    handleCompleteTask,
    handleCreateRequest,
    handleResolveRequest,
  };
}