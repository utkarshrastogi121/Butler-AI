export type RoomStatus = 'OCCUPIED' | 'DIRTY' | 'READY';

export type TaskType = 'CHECKOUT_CLEANING' | 'GUEST_REQUEST';

export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export type RequestReviewStatus = 'PROCESSED' | 'NEEDS_REVIEW' | 'RESOLVED';

export interface Room {
  id: number;
  room_number: string;
  room_type: string;
  status: RoomStatus;
  guest_name: string | null;
  last_event_timestamp: string | null;
  updated_at: string | null;
}

export interface CleaningTask {
  id: number;
  room_id: number;
  task_type: TaskType;
  description: string;
  note: string | null;
  assigned_cleaner: string | null;
  status: TaskStatus;
  created_at: string;
  completed_at: string | null;
}

export interface GuestRequest {
  id: number;
  room_id: number;
  raw_message: string;
  parsed_task: string | null;
  parsed_note: string | null;
  review_status: RequestReviewStatus;
  error_reason: string | null;
  task_id: number | null;
  created_at: string;
}

export interface RoomDetail extends Room {
  tasks: CleaningTask[];
  guest_requests: GuestRequest[];
}

export interface GuestRequestCreatePayload {
  room_number: string;
  raw_message: string;
}

export interface GuestRequestResolvePayload {
  parsed_task?: string | null;
  parsed_note?: string | null;
  create_task: boolean;
}

export interface BookingEventPayload {
  event_id: string;
  room_number: string;
  event_type: 'CHECK_IN' | 'CHECK_OUT';
  guest_name?: string | null;
  event_timestamp: string;
}

export interface BookingEventResponse {
  status: 'PROCESSED' | 'IGNORED_DUPLICATE' | 'IGNORED_OUT_OF_ORDER';
  detail: string;
}