import { type PatrolDay, type User } from "@/lib/types";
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
  activePatrolDay: PatrolDay;
  activePatrolLabel: string;
  userPatrolDay: PatrolDay | null;
  userPatrolLabel: string;
  isWithinPatrolHours: boolean;
  isMemberTonight: boolean;
}

/**
 * Mengecek apakah user adalah anggota ronda malam ini dan berada pada jam ronda aktif (19:00 - 05:00).
 * Jika jam 00:00 - 04:59, sesi ronda dihitung sebagai lanjutan malam hari sebelumnya.
 */
export function checkPatrolScanAccess(user: User | null, now: Date): PatrolAccessCheck {
  const hour = now.getHours();
  const isWithinPatrolHours = hour >= 19 || hour < 5;

  // Tentukan tanggal & hari sesi ronda aktif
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

  const userHouse = user ? mockHouses.find((h) => h.id === user.house_id) : undefined;
  const userPatrolDay = userHouse?.patrol_group ?? null;
  const userPatrolLabel = userPatrolDay
    ? PATROL_DAYS.find((d) => d.value === userPatrolDay)?.label || userPatrolDay
    : "Belum Memilih Grup Ronda";

  const isScheduledByDate = user
    ? mockPatrolSchedules.some(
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
    allowed: isMemberTonight && isWithinPatrolHours,
    reason,
    currentTimeFormatted,
    currentDateFormatted,
    activePatrolDay,
    activePatrolLabel,
    userPatrolDay,
    userPatrolLabel,
    isWithinPatrolHours,
    isMemberTonight,
  };
}
