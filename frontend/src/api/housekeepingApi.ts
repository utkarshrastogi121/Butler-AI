import axios from 'axios';
import type {
  Room,
  RoomDetail,
  RoomStatus,
  CleaningTask,
  TaskStatus,
  GuestRequest,
  GuestRequestCreatePayload,
  GuestRequestResolvePayload,
  RequestReviewStatus,
  BookingEventPayload,
  BookingEventResponse,
} from '../types/housekeeping';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- Rooms ---
export async function fetchRooms(status?: RoomStatus): Promise<Room[]> {
  const params = status ? { status } : undefined;
  const { data } = await apiClient.get<Room[]>('/api/rooms/', { params });
  return data;
}

export async function fetchRoomDetail(roomId: number): Promise<RoomDetail> {
  const { data } = await apiClient.get<RoomDetail>(`/api/rooms/${roomId}`);
  return data;
}

export async function updateRoomStatus(
  roomId: number,
  status: RoomStatus,
  guestName?: string | null
): Promise<Room> {
  const { data } = await apiClient.patch<Room>(`/api/rooms/${roomId}/status`, {
    status,
    guest_name: guestName ?? null,
  });
  return data;
}

export async function checkoutRoom(roomId: number): Promise<RoomDetail> {
  const { data } = await apiClient.post<RoomDetail>(`/api/rooms/${roomId}/checkout`);
  return data;
}

export async function sendBookingEvent(
  payload: BookingEventPayload
): Promise<BookingEventResponse> {
  const { data } = await apiClient.post<BookingEventResponse>('/api/rooms/events', payload);
  return data;
}

// --- Cleaning Tasks ---
export async function fetchTasks(
  status?: TaskStatus,
  roomId?: number
): Promise<CleaningTask[]> {
  const params: Record<string, string | number> = {};
  if (status) params.status = status;
  if (roomId) params.room_id = roomId;
  const { data } = await apiClient.get<CleaningTask[]>('/api/tasks/', { params });
  return data;
}

export async function assignCleaner(
  taskId: number,
  assignedCleaner: string
): Promise<CleaningTask> {
  const { data } = await apiClient.patch<CleaningTask>(`/api/tasks/${taskId}/assign`, {
    assigned_cleaner: assignedCleaner,
  });
  return data;
}

export async function completeTask(taskId: number): Promise<CleaningTask> {
  const { data } = await apiClient.patch<CleaningTask>(`/api/tasks/${taskId}/complete`);
  return data;
}

// --- Guest Requests ---
export async function fetchGuestRequests(
  reviewStatus?: RequestReviewStatus,
  roomId?: number
): Promise<GuestRequest[]> {
  const params: Record<string, string | number> = {};
  if (reviewStatus) params.review_status = reviewStatus;
  if (roomId) params.room_id = roomId;
  const { data } = await apiClient.get<GuestRequest[]>('/api/requests/', { params });
  return data;
}

export async function createGuestRequest(
  payload: GuestRequestCreatePayload
): Promise<GuestRequest> {
  const { data } = await apiClient.post<GuestRequest>('/api/requests/', payload);
  return data;
}

export async function resolveGuestRequest(
  requestId: number,
  payload: GuestRequestResolvePayload
): Promise<GuestRequest> {
  const { data } = await apiClient.patch<GuestRequest>(
    `/api/requests/${requestId}/resolve`,
    payload
  );
  return data;
}