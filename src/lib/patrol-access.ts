import { type PatrolDay, type User, type House, type PatrolSchedule } from "@/lib/types";
import { PATROL_DAYS } from "@/lib/constants";
import { mockHouses, mockPatrolSchedules } from "@/lib/mock-data";

const JS_DAY_TO_PATROL_DAY: PatrolDay[] = [
  "minggu",
  "senin",
  "selasa",
  "rabu",
  "kamis",
  "jumat",
  "sabtu",
];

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

export function getActiveSessionInfo(now: Date) {
  const hour = now.getHours();
  const isWithinPatrolHours = hour >= 19 || hour < 5;

  const sessionDate = new Date(now);
  if (hour < 5) {
    sessionDate.setDate(sessionDate.getDate() - 1);
  }

  const activePatrolDay = JS_DAY_TO_PATROL_DAY[sessionDate.getDay()];
  const activePatrolLabel =
    PATROL_DAYS.find((d) => d.value === activePatrolDay)?.label || activePatrolDay;

  const yyyy = sessionDate.getFullYear();
  const mm = String(sessionDate.getMonth() + 1).padStart(2, "0");
  const dd = String(sessionDate.getDate()).padStart(2, "0");
  const sessionDateStr = `${yyyy}-${mm}-${dd}`;

  return {
    isWithinPatrolHours,
    activePatrolDay,
    activePatrolLabel,
    sessionDateStr,
  };
}

export const getPatrolSessionInfo = getActiveSessionInfo;

export function getPatrolDayFromDateStr(dateStr: string): PatrolDay {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return JS_DAY_TO_PATROL_DAY[dt.getDay()];
}

export function getNextPatrolDateForGroup(group: PatrolDay, now: Date = new Date()): string {
  const { sessionDateStr } = getActiveSessionInfo(now);
  const [y, m, d] = sessionDateStr.split("-").map(Number);
  const base = new Date(y, (m || 1) - 1, d || 1);
  const targetDayIdx = JS_DAY_TO_PATROL_DAY.indexOf(group);
  const currentDayIdx = base.getDay();
  const diff = (targetDayIdx - currentDayIdx + 7) % 7;
  base.setDate(base.getDate() + diff);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export const UNLIMITED_SCAN_USERNAMES = ["admin.scan"];

/**
 * Mengecek apakah user adalah anggota ronda malam ini dan berada pada jam ronda aktif (19:00 - 05:00).
 * Akun khusus pada UNLIMITED_SCAN_USERNAMES memiliki akses scan 24 jam tanpa batas jadwal.
 */
export function checkPatrolScanAccess(
  user: User | null,
  now: Date,
  options?: { houses?: House[]; schedules?: PatrolSchedule[] }
): PatrolAccessCheck {
  const { isWithinPatrolHours, activePatrolDay, activePatrolLabel, sessionDateStr } =
    getActiveSessionInfo(now);

  const isUnlimitedUser = !!user && UNLIMITED_SCAN_USERNAMES.includes(user.username.toLowerCase());

  const housesList = options?.houses?.length ? options.houses : mockHouses;
  const schedulesList = options?.schedules?.length ? options.schedules : mockPatrolSchedules;

  const userHouse = user
    ? housesList.find((h) => h.id === user.house_id) || user.house
    : undefined;
  const userPatrolDay = userHouse?.patrol_group ?? null;
  const userPatrolLabel = isUnlimitedUser
    ? "Akses Penuh (24 Jam / Semua Hari)"
    : userPatrolDay
    ? PATROL_DAYS.find((d) => d.value === userPatrolDay)?.label || userPatrolDay
    : "Belum Memilih Grup Ronda";

  const isScheduledByDate = user
    ? schedulesList.some(
        (s) => s.patrol_date === sessionDateStr && s.user_id === user.id
      )
    : false;

  const isMemberTonight = isUnlimitedUser || (!!user && (userPatrolDay === activePatrolDay || isScheduledByDate));
  const effectiveWithinHours = isUnlimitedUser || isWithinPatrolHours;

  let reason: PatrolAccessCheck["reason"] = "ok";
  if (!isMemberTonight) {
    reason = "not_scheduled_tonight";
  } else if (!effectiveWithinHours) {
    reason = "outside_patrol_hours";
  }

  const currentTimeFormatted = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const currentDateFormatted = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return {
    allowed: isMemberTonight && effectiveWithinHours,
    reason,
    currentTimeFormatted,
    currentDateFormatted,
    sessionDateStr,
    activePatrolDay,
    activePatrolLabel,
    userPatrolDay,
    userPatrolLabel,
    isWithinPatrolHours: effectiveWithinHours,
    isMemberTonight,
  };
}
