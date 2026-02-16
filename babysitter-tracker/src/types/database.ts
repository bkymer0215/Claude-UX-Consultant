// Database row types matching Supabase schema

export type UserRole = 'admin' | 'sitter';

export interface Household {
  id: string;
  name: string;
  year_start: string; // date string
  year_end: string;   // date string
  created_at: string;
}

export interface HouseholdMember {
  household_id: string;
  user_id: string;
  role: UserRole;
  display_name: string | null;
  created_at: string;
}

export interface Settings {
  household_id: string;
  hourly_rate: number;
  allow_sitter_edit_approved: boolean;
  updated_at: string;
}

export interface TimeEntry {
  id: string;
  household_id: string;
  sitter_user_id: string;
  work_date: string; // YYYY-MM-DD
  start_utc: string; // ISO timestamp
  end_utc: string;   // ISO timestamp
  break_minutes: number;
  notes: string | null;
  created_by: string;
  created_by_role: UserRole;
  approved: boolean;
  approved_by: string | null;
  approved_at: string | null;
  admin_override: boolean;
  is_active: boolean;
  updated_at: string;
}

export interface TimeEntryInsert {
  household_id: string;
  sitter_user_id: string;
  work_date: string;
  start_utc: string;
  end_utc: string;
  break_minutes?: number;
  notes?: string;
  created_by: string;
  created_by_role: UserRole;
  approved?: boolean;
  admin_override?: boolean;
  is_active?: boolean;
}

export interface MyHousehold {
  household_id: string;
  role: UserRole;
  display_name: string | null;
  household_name: string;
}
