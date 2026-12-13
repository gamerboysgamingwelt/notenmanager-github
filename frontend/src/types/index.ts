export type GradeType = string;

export type SchoolTypeId =
  | 'realschule'
  | 'gymnasium_mittel'
  | 'gymnasium_ober'
  | 'fos_bos'
  | 'mittelschule'
  | 'grundschule'
  | 'berufsschule'
  | 'custom';

export type GradingScale = '1-6' | '0-15';
export type SemesterFilter = 'all' | '1' | '2';

export type PortalId =
  | 'schulmanager'
  | 'webuntis'
  | 'elternportal'
  | 'mebis_bycs'
  | 'iserv_edupage'
  | 'personal_cal'
  | 'other_ics'
  | 'none';

export interface ProfileCalendarFeed {
  id: string;
  label: string;
  url: string;
  category: string;
  color: string;
  portal?: PortalId;
}

export interface SchoolProfile {
  id: string;
  label: string;
  schoolType: SchoolTypeId;
  gradingScale: GradingScale;
  branch?: string;
  examMode?: boolean; // e.g. 10. Kl. Abschlussprüfung / Quali / Übertritt / Abitur
  calendarPortal?: PortalId;
  calendarFeeds?: ProfileCalendarFeed[];
}

export interface User {
  id: number;
  email: string;
  name: string;
  school_class: string;
  school_year: string;
  school_type?: SchoolTypeId;
  grading_scale?: GradingScale;
  branch?: string;
  share_token: string | null;
  notify_3d: number;
  notify_1d: number;
  notify_day_of: number;
  is_admin?: boolean;
}

export interface Subject {
  id: number;
  short_name: string;
  full_name: string;
  teacher: string;
  is_promotion_subject: number;
  weighting_mode?: '2:1' | '1:1';
  created_at?: string;
}

export interface Grade {
  id: number;
  subject_id: number;
  value: number;
  weight: number;
  type: GradeType;
  date: string;
  note: string;
  semester?: '1' | '2';
  tendency?: '' | '+' | '-';
  calendar_event_uid?: string | null;
  created_at?: string;
  isSim?: boolean;
}

export interface IcalFeed {
  id: number;
  label: string;
  url: string;
  category: string;
  color: string;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
}

export interface CalendarEvent {
  id: number;
  feed_id: number;
  uid: string;
  title: string;
  description: string;
  location: string;
  start_date: string;
  end_date: string | null;
  all_day: number;
  category: string;
  color: string;
  is_exam: number;
  subject_hint: string;
  has_grade: number;
}

export interface FeedbackItem {
  id: number;
  author_name: string;
  category: 'Vorschlag' | 'Bug-Report';
  title: string;
  description: string;
  status: 'Neu' | 'In Arbeit' | 'Geplant' | 'Gefixt' | 'Umgesetzt' | 'Abgelehnt';
  created_at: string;
}

export interface PushConfig {
  enabled: boolean;
  vapidPublicKey: string;
  subscriptionCount: number;
  settings: {
    notify_3d: boolean;
    notify_1d: boolean;
    notify_day_of: boolean;
  };
}
