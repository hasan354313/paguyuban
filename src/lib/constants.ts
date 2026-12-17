import { type UserRole, type PermissionMap, type PatrolDay } from "./types";

export const APP_NAME = "Paguyuban Perumahan Bukit Tentrem";
export const APP_SHORT_NAME = "PATREM";
export const APP_ADDRESS = "Jambean, Triwidadi, Pajangan, Bantul";
export const APP_EST = "EST. 2016";
export const APP_LOGO_PATH = "/logo-patrem.jpg";
export const APP_DESCRIPTION = "Sistem Manajemen Paguyuban Perumahan Bukit Tentrem";
export const APP_VERSION = "1.0.0";
export const DEFAULT_WARGA_PASSWORD = "warga123";

// Approval threshold - pengeluaran di atas nominal ini butuh approval
export const EXPENSE_APPROVAL_THRESHOLD = 500_000;

// Nominal iuran bulanan warga
export const DUES_BREAKDOWN = {
  total: 50_000,
  kas_warga: 10_000,
  kebersihan: 40_000,
} as const;

export function calculateDuesAmounts(cleanlinessSubscribed = true) {
  const kas_amount = DUES_BREAKDOWN.kas_warga;
  const cleanliness_amount = cleanlinessSubscribed ? DUES_BREAKDOWN.kebersihan : 0;
  return {
    kas_amount,
    cleanliness_amount,
    amount: kas_amount + cleanliness_amount,
  };
}

// Role quota limits
export const ROLE_QUOTAS: Record<Exclude<UserRole, 'warga'>, number> = {
  ketua: 1,
  wakil: 1,
  sekretaris: 2,
  bendahara: 2,
  inventaris: 1,
};

// Quick nominal options for jimpitan
export const JIMPITAN_NOMINALS = [500, 1000, 2000];

// Block letter options A-Z
export const BLOCK_LETTERS: string[] = Array.from({ length: 26 }, (_, i) =>
  String.fromCharCode(65 + i)
);

// 7-day weekly patrol groups
export const PATROL_DAYS: { value: PatrolDay; label: string; shortLabel: string }[] = [
  { value: "senin", label: "Malam Senin", shortLabel: "Senin" },
  { value: "selasa", label: "Malam Selasa", shortLabel: "Selasa" },
  { value: "rabu", label: "Malam Rabu", shortLabel: "Rabu" },
  { value: "kamis", label: "Malam Kamis", shortLabel: "Kamis" },
  { value: "jumat", label: "Malam Jumat", shortLabel: "Jumat" },
  { value: "sabtu", label: "Malam Sabtu", shortLabel: "Sabtu" },
  { value: "minggu", label: "Malam Minggu", shortLabel: "Minggu" },
];

// Cash categories
export const CASH_CATEGORIES = {
  income: [
    { id: 1, name: "Iuran Bulanan", type: "income" as const },
    { id: 2, name: "Jimpitan Ronda", type: "income" as const },
    { id: 3, name: "Sewa Inventaris", type: "income" as const },
    { id: 4, name: "Denda Keterlambatan", type: "income" as const },
    { id: 5, name: "Sumbangan/Donasi", type: "income" as const },
    { id: 6, name: "Lain-lain (Masuk)", type: "income" as const },
  ],
  expense: [
    { id: 7, name: "Keamanan", type: "expense" as const },
    { id: 8, name: "Kebersihan", type: "expense" as const },
    { id: 9, name: "Perbaikan Fasilitas", type: "expense" as const },
    { id: 10, name: "Sosial & Kegiatan", type: "expense" as const },
    { id: 11, name: "Perlengkapan", type: "expense" as const },
    { id: 12, name: "Lain-lain (Keluar)", type: "expense" as const },
  ],
};

// Permission map per role
export const ROLE_PERMISSIONS: Record<UserRole, PermissionMap> = {
  ketua: {
    kas: { view: true, create: true, edit: true, delete: true, approve: true },
    jimpitan: { view: true, scan: true, generate_qr: true, verify: true, manage_schedule: true },
    inventaris: { view: true, create: true, edit: true, delete: true, approve_loan: true, approve_delete: true },
    warga: { view: true, create: true, edit: true, delete: true, approve_surat: true },
    pengurus: { view: true, manage: true, transfer_ketua: true, view_audit: true },
  },
  wakil: {
    kas: { view: true, create: false, edit: false, delete: false, approve: true },
    jimpitan: { view: true, scan: false, generate_qr: false, verify: false, manage_schedule: false },
    inventaris: { view: true, create: false, edit: true, delete: false, approve_loan: false, approve_delete: false },
    warga: { view: true, create: false, edit: false, delete: false, approve_surat: true },
    pengurus: { view: true, manage: false, transfer_ketua: false, view_audit: true },
  },
  sekretaris: {
    kas: { view: true, create: false, edit: false, delete: false, approve: false },
    jimpitan: { view: true, scan: false, generate_qr: false, verify: false, manage_schedule: true },
    inventaris: { view: true, create: false, edit: false, delete: false, approve_loan: false, approve_delete: false },
    warga: { view: true, create: true, edit: true, delete: true, approve_surat: false },
    pengurus: { view: false, manage: false, transfer_ketua: false, view_audit: false },
  },
  bendahara: {
    kas: { view: true, create: true, edit: true, delete: false, approve: false },
    jimpitan: { view: true, scan: true, generate_qr: false, verify: true, manage_schedule: false },
    inventaris: { view: true, create: false, edit: false, delete: false, approve_loan: false, approve_delete: false },
    warga: { view: true, create: false, edit: false, delete: false, approve_surat: false },
    pengurus: { view: false, manage: false, transfer_ketua: false, view_audit: false },
  },
  inventaris: {
    kas: { view: true, create: false, edit: false, delete: false, approve: false },
    jimpitan: { view: false, scan: false, generate_qr: false, verify: false, manage_schedule: false },
    inventaris: { view: true, create: true, edit: true, delete: true, approve_loan: true, approve_delete: false },
    warga: { view: true, create: false, edit: false, delete: false, approve_surat: false },
    pengurus: { view: false, manage: false, transfer_ketua: false, view_audit: false },
  },
  warga: {
    kas: { view: true, create: false, edit: false, delete: false, approve: false },
    jimpitan: { view: true, scan: false, generate_qr: false, verify: false, manage_schedule: false },
    inventaris: { view: true, create: false, edit: false, delete: false, approve_loan: false, approve_delete: false },
    warga: { view: true, create: false, edit: false, delete: false, approve_surat: false },
    pengurus: { view: false, manage: false, transfer_ketua: false, view_audit: false },
  },
};

// Sidebar navigation items
export const NAV_ITEMS = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: "LayoutDashboard",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
  },
  {
    title: "Kas & Keuangan",
    href: "/kas",
    icon: "Wallet",
    roles: ["ketua", "wakil", "sekretaris", "bendahara"] as UserRole[],
    children: [
      { title: "Ringkasan Kas", href: "/kas", icon: "BarChart3" },
      { title: "Iuran Warga", href: "/kas/iuran", icon: "Receipt" },
      { title: "Buku Kas", href: "/kas/transaksi", icon: "BookOpen" },
      { title: "Persetujuan", href: "/kas/approval", icon: "CheckCircle" },
    ],
  },
  {
    title: "Iuran Warga",
    href: "/kas/iuran",
    icon: "Receipt",
    roles: ["warga"] as UserRole[],
  },
  {
    title: "Jimpitan & Ronda",
    href: "/jimpitan",
    icon: "QrCode",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
    children: [
      { title: "Rekap Jimpitan", href: "/jimpitan", icon: "List" },
      { title: "Scan QR", href: "/jimpitan/scan", icon: "ScanLine" },
      { title: "Jadwal Ronda", href: "/jimpitan/jadwal", icon: "Calendar" },
      { title: "Absensi Ronda", href: "/jimpitan/absensi", icon: "ClipboardCheck" },
      {
        title: "QR Rumah",
        href: "/jimpitan/qr-generator",
        icon: "Printer",
        roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris"] as UserRole[],
      },
    ],
  },
  {
    title: "Inventaris",
    href: "/inventaris",
    icon: "Package",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
    children: [
      { title: "Katalog Aset", href: "/inventaris", icon: "Archive" },
      { title: "Peminjaman", href: "/inventaris/peminjaman", icon: "ArrowLeftRight" },
      {
        title: "Denda Peminjaman",
        href: "/inventaris/denda",
        icon: "AlertTriangle",
        roles: ["ketua", "wakil", "bendahara", "inventaris"] as UserRole[],
      },
    ],
  },
  {
    title: "Data Warga",
    href: "/warga",
    icon: "Users",
    roles: ["ketua", "wakil", "sekretaris"] as UserRole[],
  },
  {
    title: "Pengumuman",
    href: "/pengumuman",
    icon: "Megaphone",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
  },
  {
    title: "Notulensi Rapat",
    href: "/notulensi",
    icon: "FileText",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
  },
  {
    title: "Manajemen Pengurus",
    href: "/pengurus",
    icon: "Shield",
    roles: ["ketua", "wakil"] as UserRole[],
    children: [
      { title: "Daftar Pengurus", href: "/pengurus", icon: "UserCog" },
      { title: "Serah Terima Jabatan", href: "/pengurus/sertijab", icon: "ArrowRightLeft" },
      { title: "Audit Log", href: "/pengurus/audit", icon: "FileSearch" },
    ],
  },
  {
    title: "Profil Saya",
    href: "/profil",
    icon: "UserCircle",
    roles: ["ketua", "wakil", "sekretaris", "bendahara", "inventaris", "warga"] as UserRole[],
  },
];
