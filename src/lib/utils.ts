import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function parseDateSafe(date: string | Date): Date {
  if (date instanceof Date) return date;
  const trimmed = date.trim();
  // Parse YYYY-MM-DD at noon WIB so UTC offset never shifts the calendar day
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00+07:00`);
  }
  return new Date(trimmed);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseDateSafe(date));
}

export function formatDateTime(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parseDateSafe(date));
}

export function formatShortDate(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parseDateSafe(date));
}

export function formatPeriodMonth(period: string): string {
  if (!period || period === "all") return "Semua Bulan";
  const [year, month] = period.split("-");
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  const idx = parseInt(month, 10) - 1;
  if (!year || Number.isNaN(idx) || !monthNames[idx]) return period;
  return `${monthNames[idx]} ${year}`;
}

export function getCurrentPeriod(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? String(new Date().getFullYear());
  const m = parts.find((p) => p.type === "month")?.value ?? String(new Date().getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getRoleName(role: string): string {
  const names: Record<string, string> = {
    ketua: "Ketua Paguyuban",
    wakil: "Wakil Paguyuban",
    sekretaris: "Sekretaris",
    bendahara: "Bendahara",
    inventaris: "Seksi Inventaris",
    warga: "Warga",
  };
  return names[role] || role;
}

export function getRoleBadgeColor(role: string): string {
  const colors: Record<string, string> = {
    ketua: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    wakil: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
    sekretaris: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    bendahara: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    inventaris: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
    warga: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
  };
  return colors[role] || colors.warga;
}

export function getStatusBadgeColor(status: string): string {
  const colors: Record<string, string> = {
    paid: "bg-green-100 text-green-800",
    unpaid: "bg-red-100 text-red-800",
    pending: "bg-yellow-100 text-yellow-800",
    approved: "bg-green-100 text-green-800",
    rejected: "bg-red-100 text-red-800",
    open: "bg-blue-100 text-blue-800",
    waiting_handover: "bg-yellow-100 text-yellow-800",
    verified: "bg-green-100 text-green-800",
    requested: "bg-yellow-100 text-yellow-800",
    borrowed: "bg-blue-100 text-blue-800",
    returned: "bg-green-100 text-green-800",
    occupied: "bg-green-100 text-green-800",
    empty: "bg-gray-100 text-gray-800",
  };
  return colors[status] || "bg-gray-100 text-gray-800";
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    paid: "Lunas",
    unpaid: "Belum Bayar",
    pending: "Menunggu Persetujuan",
    approved: "Disetujui",
    rejected: "Ditolak",
    open: "Aktif",
    waiting_handover: "Menunggu Setoran",
    verified: "Terverifikasi",
    requested: "Diajukan",
    borrowed: "Dipinjam",
    returned: "Dikembalikan",
    occupied: "Dihuni",
    empty: "Kosong",
  };
  return labels[status] || status;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function generateUsername(fullName: string, blockNumber: string): string {
  const cleanName =
    fullName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, ".")
      .replace(/^\.+|\.+$/g, "") || "warga";
  const cleanBlock = blockNumber
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, "");
  return cleanBlock ? `${cleanName}.${cleanBlock}` : cleanName;
}

export function cleanBlockCode(blockNumber: string): string {
  return blockNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatBlockNumber(blok: string, houseNumber: string): string {
  const cleanBlok = blok.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
  const cleanNo = houseNumber.replace(/\D/g, "");
  if (!cleanBlok || !cleanNo) return "";
  return `${cleanBlok}-${cleanNo}`;
}

export function parseBlockNumber(blockNumber: string): { blok: string; houseNumber: string } {
  const trimmed = blockNumber.trim().toUpperCase();
  const match = trimmed.match(/^([A-Z])[-\s]*(.*)$/);
  if (match) {
    return { blok: match[1], houseNumber: match[2] || "" };
  }
  return { blok: "A", houseNumber: trimmed };
}

export function makeHouseId(blockNumber: string): string {
  return `house-${cleanBlockCode(blockNumber)}`;
}

export function makeUserId(blockNumber: string, seq = 1): string {
  const code = cleanBlockCode(blockNumber);
  return seq <= 1 ? `usr-${code}` : `usr-${code}-${seq}`;
}

export function makeDuesId(blockNumber: string, periodMonth: string): string {
  return `dues-${cleanBlockCode(blockNumber)}-${periodMonth}`;
}

export function generateQrToken(blockNumber: string, numericCode: number): string {
  return `QR-${cleanBlockCode(blockNumber)}-${numericCode}`;
}

export function makeRecordId(prefix: string, dateStr?: string): string {
  let ymd = "";
  if (dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    ymd = dateStr.slice(0, 10).replace(/-/g, "");
  } else {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    ymd = `${y}${m}${d}`;
  }
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase().padEnd(5, "0");
  return `${prefix.toUpperCase()}-${ymd}-${rand}`;
}

export function terbilangRupiah(amount: number): string {
  const n = Math.floor(Math.abs(amount));
  if (n === 0) return "Nol rupiah";

  const satuan = [
    "", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan",
    "sepuluh", "sebelas",
  ];

  const convert = (num: number): string => {
    if (num < 12) return satuan[num];
    if (num < 20) return `${satuan[num - 10]} belas`;
    if (num < 100) return `${satuan[Math.floor(num / 10)]} puluh ${convert(num % 10)}`.trim();
    if (num < 200) return `seratus ${convert(num - 100)}`.trim();
    if (num < 1000) return `${satuan[Math.floor(num / 100)]} ratus ${convert(num % 100)}`.trim();
    if (num < 2000) return `seribu ${convert(num - 1000)}`.trim();
    if (num < 1_000_000) return `${convert(Math.floor(num / 1000))} ribu ${convert(num % 1000)}`.trim();
    if (num < 1_000_000_000) return `${convert(Math.floor(num / 1_000_000))} juta ${convert(num % 1_000_000)}`.trim();
    return `${convert(Math.floor(num / 1_000_000_000))} miliar ${convert(num % 1_000_000_000)}`.trim();
  };

  const words = convert(n).replace(/\s+/g, " ").trim();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} rupiah`;
}
