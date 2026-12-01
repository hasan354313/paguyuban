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

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatShortDate(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatPeriodMonth(period: string): string {
  const [year, month] = period.split("-");
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  return `${monthNames[parseInt(month) - 1]} ${year}`;
}

export function getCurrentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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
  const cleanName = fullName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, ".");
  const cleanBlock = blockNumber
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, "");
  return cleanBlock ? `${cleanName}.${cleanBlock}` : cleanName;
}
