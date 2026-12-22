// ============================================================================
// PAGUYUBAN DASHBOARD - TYPE DEFINITIONS
// ============================================================================

// --- Enums ---
export type UserRole = 'ketua' | 'wakil' | 'sekretaris' | 'bendahara' | 'inventaris' | 'warga';
export type HouseStatus = 'occupied' | 'empty';
export type DuesStatus = 'unpaid' | 'paid';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'approved' | 'rejected';
export type ReferenceType = 'dues' | 'jimpitan' | 'inventory_fee' | 'manual';
export type JimpitanSessionStatus = 'open' | 'waiting_handover' | 'verified';
export type LoanStatus = 'requested' | 'approved' | 'borrowed' | 'returned' | 'rejected';
export type DamageFeeStatus = 'none' | 'unpaid' | 'paid';
export type PatrolAttendanceStatus = 'hadir' | 'izin' | 'alfa';
export type PatrolDay = 'senin' | 'selasa' | 'rabu' | 'kamis' | 'jumat' | 'sabtu' | 'minggu';
export type OtpChannel = 'whatsapp' | 'email';
export type OtpPurpose = 'reset_password' | 'transfer_ketua' | 'change_phone';
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'TRANSFER_ROLE';

// --- Models ---
export interface House {
  id: string;
  block_number: string;
  head_of_family: string;
  qr_token: string;
  status: HouseStatus;
  phone_wa?: string;
  patrol_group?: PatrolDay | null;
  joined_at?: string;
  cleanliness_subscribed?: boolean;
}

export interface User {
  id: string;
  house_id: string;
  username: string;
  full_name: string;
  email: string;
  phone_wa: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  house?: House;
}

export interface RoleHistory {
  id: string;
  user_id: string;
  role: UserRole;
  assigned_by: string;
  started_at: string;
  ended_at: string | null;
  user?: User;
  assigner?: User;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: AuditAction;
  table_name: string;
  record_id: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
  user?: User;
}

export interface CashCategory {
  id: number;
  name: string;
  type: TransactionType;
}

export interface DuesBill {
  id: string;
  house_id: string;
  period_month: string; // YYYY-MM
  amount: number;
  kas_amount?: number;
  cleanliness_amount?: number;
  status: DuesStatus;
  paid_at: string | null;
  received_by: string | null;
  house?: House;
  receiver?: User;
}

export interface CashTransaction {
  id: string;
  category_id: number;
  type: TransactionType;
  amount: number;
  description: string;
  proof_image_url: string | null;
  status: TransactionStatus;
  reference_type: ReferenceType | null;
  reference_id: string | null;
  created_by: string;
  approved_by: string | null;
  transaction_date: string;
  category?: CashCategory;
  creator?: User;
  approver?: User;
}

export interface PatrolSchedule {
  id: string;
  patrol_date: string;
  user_id: string;
  created_by: string;
  user?: User;
}

export interface PatrolAttendance {
  id: string;
  patrol_date: string;
  user_id: string;
  status: PatrolAttendanceStatus;
  check_in_time: string | null;
  notes: string;
  recorded_by: string;
}

export interface JimpitanSession {
  id: string;
  patrol_date: string;
  closed_by: string | null;
  total_amount: number;
  status: JimpitanSessionStatus;
  verified_by: string | null;
  verified_at: string | null;
  logs?: JimpitanLog[];
}

export interface JimpitanLog {
  id: string;
  session_id: string;
  house_id: string;
  scanned_by: string;
  amount: number;
  is_empty: boolean;
  scanned_at: string;
  house?: House;
  scanner?: User;
}

export interface InventoryItem {
  id: string;
  asset_code: string;
  name: string;
  total_qty: number;
  available_qty: number;
  damaged_qty: number;
  location: string;
  rental_fee: number;
}

export interface InventoryLoan {
  id: string;
  item_id: string;
  borrower_id: string;
  qty: number;
  loan_date: string;
  due_date: string;
  returned_at: string | null;
  status: LoanStatus;
  damage_fee: number;
  damage_fee_status?: DamageFeeStatus;
  damage_fee_notes?: string | null;
  damage_fee_paid_at?: string | null;
  damage_fee_received_by?: string | null;
  handled_by: string | null;
  delete_request_status?: 'pending' | 'rejected' | null;
  delete_requested_by?: string | null;
  delete_requested_at?: string | null;
  delete_rejected_by?: string | null;
  delete_rejected_at?: string | null;
  item?: InventoryItem;
  borrower?: User;
  handler?: User;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  created_by: string;
  approved_by: string | null;
  published_at: string;
  creator?: User;
}

export type MeetingAttendanceStatus = "hadir" | "izin" | "alfa";

export interface MeetingAttendance {
  id: string;
  meeting_id: string;
  house_id: string | null;
  participant_name: string;
  block_number: string;
  status: MeetingAttendanceStatus | string;
  notes?: string | null;
}

export interface MeetingNote {
  id: string;
  meeting_number: number;
  meeting_date: string;
  host_house_id: string | null;
  host_name: string;
  summary: string;
  created_by: string;
  approved_by_ketua: string | null;
  approved_ketua_at: string | null;
  approved_by_wakil: string | null;
  approved_wakil_at: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
  host_house?: House | null;
  creator?: User | null;
  ketua_approver?: User | null;
  wakil_approver?: User | null;
  attendances?: MeetingAttendance[];
}

// --- Dashboard Summary ---
export interface DashboardSummary {
  total_saldo: number;
  pemasukan_bulan_ini: number;
  pengeluaran_bulan_ini: number;
  jimpitan_minggu_ini: number;
  aset_dipinjam: number;
  total_rumah: number;
  warga_aktif: number;
  iuran_lunas_bulan_ini: number;
  iuran_belum_bulan_ini: number;
}

export interface ChartDataPoint {
  month: string;
  pemasukan: number;
  pengeluaran: number;
}

// --- Auth ---
export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

// --- Notification ---
export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
  created_at: string;
}

// --- RBAC Permission Map ---
export interface PermissionMap {
  kas: { view: boolean; create: boolean; edit: boolean; delete: boolean; approve: boolean };
  jimpitan: { view: boolean; scan: boolean; generate_qr: boolean; verify: boolean; manage_schedule: boolean };
  inventaris: { view: boolean; create: boolean; edit: boolean; delete: boolean; approve_loan: boolean; approve_delete: boolean };
  warga: { view: boolean; create: boolean; edit: boolean; delete: boolean; approve_surat: boolean };
  pengurus: { view: boolean; manage: boolean; transfer_ketua: boolean; view_audit: boolean };
}
