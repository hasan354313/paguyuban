import { type House, type PatrolDay, type PatrolSchedule, type User } from "@/lib/types";
import { PATROL_DAYS } from "@/lib/constants";
import { mockHouses, mockPatrolSchedules } from "@/lib/mock-data";

export const PATROL_TIMEZONE = "Asia/Jakarta";

/**
 * Pemetaan Date.getDay() (0 = Minggu .. 6 = Sabtu) ke PatrolDay sesuai penamaan malam di Indonesia:
 * - Minggu malam (0) = Malam Senin ("senin")
 * - Senin malam  (1) = Malam Selasa ("selasa")
 * - Selasa malam (2) = Malam Rabu ("rabu")
 * - Rabu malam   (3) = Malam Kamis ("kamis")
 * - Kamis malam  (4) = Malam Jumat ("jumat")
 * - Jumat malam  (5) = Malam Sabtu ("sabtu")
 * - Sabtu malam  (6) = Malam Minggu ("minggu")
 */
export const JS_DAY_TO_PATROL_DAY: PatrolDay[] = [
  "senin",
  "selasa",
  "rabu",
  "kamis",
  "jumat",
  "sabtu",
  "minggu",
];

export interface PatrolAccessOptions {
  houses?: House[];
  schedules?: PatrolSchedule[];
}

export interface PatrolAccessCheck {
  allowed: boolean;
  reason: "ok" | "not_scheduled_tonight" | "outside_patrol_hours";
  currentTimeFormatted: string;
  currentDateFormatted: string;
  sessionDateStr: string;
  activePatrolDay: PatrolDay;
  activePatrolLabel: string;
  userPatrolDay: PatrolDay | null;
  userPatrolLabel: string;
  isWithinPatrolHours: boolean;
  isMemberTonight: boolean;
}

function getJakartaParts(now: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  dayOfWeek: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PATROL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const rawHour = Number(map.hour);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: rawHour === 24 ? 0 : rawHour,
    dayOfWeek: weekdayMap[map.weekday] ?? 0,
  };
}

function formatUtcDateStr(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getJakartaDateStr(now: Date = new Date()): string {
  const parts = getJakartaParts(now);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function getPatrolSessionInfo(now: Date = new Date()) {
  const parts = getJakartaParts(now);
  const isWithinPatrolHours = parts.hour >= 19 || parts.hour < 5;

  const sessionCal = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (parts.hour < 5) {
    sessionCal.setUTCDate(sessionCal.getUTCDate() - 1);
  }

  const sessionDayOfWeek = sessionCal.getUTCDay();
  const sessionDateStr = formatUtcDateStr(sessionCal);
  const activePatrolDay = JS_DAY_TO_PATROL_DAY[sessionDayOfWeek];
  const activePatrolLabel =
    PATROL_DAYS.find((d) => d.value === activePatrolDay)?.label || activePatrolDay;

  return {
    sessionCal,
    sessionDateStr,
    sessionDayOfWeek,
    activePatrolDay,
    activePatrolLabel,
    isWithinPatrolHours,
  };
}

/**
 * Menghitung tanggal kalender (YYYY-MM-DD WIB) terdekat berikutnya (atau hari ini)
 * untuk grup malam ronda tertentu berdasarkan sesi aktif saat ini.
 */
export function getNextPatrolDateForGroup(patrolGroup: PatrolDay, now: Date = new Date()): string {
  const { sessionCal, sessionDayOfWeek } = getPatrolSessionInfo(now);
  const targetJsDay = JS_DAY_TO_PATROL_DAY.indexOf(patrolGroup);
  if (targetJsDay < 0) return formatUtcDateStr(sessionCal);

  const diffDays = (targetJsDay - sessionDayOfWeek + 7) % 7;
  const targetCal = new Date(sessionCal);
  targetCal.setUTCDate(targetCal.getUTCDate() + diffDays);
  return formatUtcDateStr(targetCal);
}

/**
 * Mengonversi tanggal YYYY-MM-DD menjadi grup malam ronda (PatrolDay) sesuai kalender Indonesia.
 */
export function getPatrolDayFromDateStr(dateStr: string): PatrolDay | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(utcDate.getTime())) return null;
  return JS_DAY_TO_PATROL_DAY[utcDate.getUTCDay()] ?? null;
}

/**
 * Mengecek apakah user adalah anggota ronda malam ini dan berada pada jam ronda aktif (19:00 - 05:00 WIB).
 * Jika jam 00:00 - 04:59, sesi ronda dihitung sebagai lanjutan malam hari sebelumnya.
 */
export function checkPatrolScanAccess(
  user: User | null,
  now: Date,
  options?: PatrolAccessOptions
): PatrolAccessCheck {
  const {
    sessionDateStr,
    activePatrolDay,
    activePatrolLabel,
    isWithinPatrolHours,
  } = getPatrolSessionInfo(now);

  const userHouse = user
    ? options?.houses?.find((h) => h.id === user.house_id) ??
      user.house ??
      (!options?.houses ? mockHouses.find((h) => h.id === user.house_id) : undefined)
    : undefined;

  const userPatrolDay = userHouse?.patrol_group ?? null;
  const userPatrolLabel = userPatrolDay
    ? PATROL_DAYS.find((d) => d.value === userPatrolDay)?.label || userPatrolDay
    : "Belum Memilih Grup Ronda";

  const schedulesList = options?.schedules ?? mockPatrolSchedules;
  const isScheduledByDate = user
    ? schedulesList.some(
        (s) => s.patrol_date === sessionDateStr && s.user_id === user.id
      )
    : false;

  const isMemberTonight = !!user && (userPatrolDay === activePatrolDay || isScheduledByDate);

  let reason: PatrolAccessCheck["reason"] = "ok";
  if (!isMemberTonight) {
    reason = "not_scheduled_tonight";
  } else if (!isWithinPatrolHours) {
    reason = "outside_patrol_hours";
  }

  const currentTimeFormatted = now.toLocaleTimeString("id-ID", {
    timeZone: PATROL_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const currentDateFormatted = now.toLocaleDateString("id-ID", {
    timeZone: PATROL_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return {
    allowed: isMemberTonight && isWithinPatrolHours,
    reason,
    currentTimeFormatted,
    currentDateFormatted,
    sessionDateStr,
    activePatrolDay,
    activePatrolLabel,
    userPatrolDay,
    userPatrolLabel,
    isWithinPatrolHours,
    isMemberTonight,
  };
}
