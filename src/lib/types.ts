/** Database row types (mirrors the SQL schema in supabase/migrations). */

export type CategoryCode = "PIL-REG" | "PIL-PFD" | "ITL-REG" | "ITL-PFD";
export type CourseName = "Public International Law" | "International Trade Law";
export type StudentCategoryName = "Regular" | "PfD";
export type EmailStatus = "pending" | "sent" | "failed";

export interface Submission {
  id: string;
  reference: string;
  category_code: CategoryCode;
  course: CourseName;
  student_category: StudentCategoryName;
  student_name: string;
  student_id: string;
  student_id_normalized: string;
  student_email: string;
  original_filename: string;
  storage_path: string;
  file_size: number;
  mime_type: string;
  /** "replaced" = superseded by a later submission from the same student. */
  status: "received" | "withdrawn" | "replaced";
  /** The submission that replaced this one (when status is "replaced"). */
  replaced_by?: string | null;
  replaced_at?: string | null;
  /** Started after the deadline, during the late-submission window. */
  is_late?: boolean;
  /** The deadline that applied when a late submission was made. */
  deadline_at?: string | null;
  email_status: EmailStatus;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: "teacher" | "admin" | "super_admin";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailDeliveryLog {
  id: string;
  submission_id: string;
  recipient: string;
  subject: string | null;
  status: EmailStatus;
  attempts: number;
  error_message: string | null;
  provider_message_id: string | null;
  last_attempt_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface DashboardStats {
  total: number;
  pil: number;
  itl: number;
  regular: number;
  pfd: number;
  emailFailed: number;
  late: number;
  byCategory: Record<CategoryCode, number>;
}
