export interface Coach {
  id: number;
  name: string;
  color: string;
  email: string;
  phone: string;
  role: string;
  active: number; // 0|1
}

export interface TeamMember {
  id: number;
  name: string;
}

export interface ClassType {
  id: number;
  name: string;
  type: 'school' | 'private' | 'competition';
  rate: number;
  color: string;
}

export interface Session {
  id: number;
  date: string;         // YYYY-MM-DD
  start_time: string;   // HH:MM
  end_time: string;     // HH:MM
  venue: string | null;
  class_type_id: number | null;
  status: 'scheduled' | 'completed' | 'cancelled';
  remarks: string | null;
  rrule: string | null;
  recurrence_master_id: number | null;
  original_start: string | null;
  is_cancelled: number;
}

export interface SessionDetail extends Session {
  classType: ClassType | null;
  coaches: Coach[];
  members: TeamMember[];
}

/** A fully-resolved calendar event (one occurrence) */
export interface CalEvent {
  id: string;             // unique per occurrence
  sessionId: number;
  masterId: number | null;
  originalStart: string | null;
  date: string;
  startTime: string;
  endTime: string;
  venue: string | null;
  remarks: string | null;
  status: string;
  classType: ClassType | null;
  coaches: Coach[];
  members: TeamMember[];
  isRecurring: boolean;
}

export interface SessionFormData {
  date: string;
  start_time: string;
  end_time: string;
  venue?: string;
  class_type_id?: number | null;
  coach_ids?: number[];
  member_ids?: number[];
  status?: string;
  remarks?: string;
  rrule?: string | null;
}

export type RecurrenceScope = 'one' | 'following' | 'all';

export interface Invoice {
  id: number;
  coach_id: number;
  month: number;
  year: number;
  total: number;
  adjustment: number;
  adjustment_note: string | null;
  status: 'draft' | 'sent' | 'paid';
}

export interface InvoiceWithCoach extends Invoice {
  coach: Coach;
  sessionCount: number;
}
