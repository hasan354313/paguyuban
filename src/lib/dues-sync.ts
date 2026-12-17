import { prisma } from "@/lib/prisma";
import { calculateDuesAmounts } from "@/lib/constants";
import { makeDuesId } from "@/lib/utils";

export function getCurrentPeriodMonth(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function getRecentPeriodMonths(count = 5, date = new Date()): string[] {
  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(date.getFullYear(), date.getMonth() - i, 1);
    list.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  }
  return list;
}

/**
 * Menghasilkan daftar YYYY-MM dari bulan mulai (inklusif) hingga bulan akhir (inklusif),
 * dibatasi maksimal 36 bulan agar aman.
 */
export function getPeriodMonthsRange(startPeriod: string, endPeriod: string): string[] {
  if (!/^\d{4}-\d{2}$/.test(startPeriod) || !/^\d{4}-\d{2}$/.test(endPeriod)) {
    return [];
  }
  if (startPeriod > endPeriod) return [];

  const [sy, sm] = startPeriod.split("-").map(Number);
  const [ey, em] = endPeriod.split("-").map(Number);
  const result: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;

  while ((y < ey || (y === ey && m <= em)) && guard < 36) {
    result.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return result;
}

/**
 * Menyelaraskan tagihan iuran bulanan untuk seluruh rumah berstatus occupied
 * pada periode YYYY-MM yang diminta, hanya mulai dari bulan warga bergabung (joined_at).
 */
export async function syncDuesBillsForPeriods(periods: string[]): Promise<void> {
  const validPeriods = Array.from(
    new Set(periods.filter((p) => /^\d{4}-\d{2}$/.test(p)))
  );
  if (validPeriods.length === 0) return;

  const [occupiedHouses, existingBills] = await Promise.all([
    prisma.house.findMany({
      where: { status: "occupied" },
      select: { id: true, block_number: true, joined_at: true, cleanliness_subscribed: true },
    }),
    prisma.duesBill.findMany({
      where: { period_month: { in: validPeriods } },
      select: { house_id: true, period_month: true },
    }),
  ]);

  if (occupiedHouses.length === 0) return;

  const existingSet = new Set(
    existingBills.map((b) => `${b.house_id}:${b.period_month}`)
  );

  const missing: {
    id: string;
    house_id: string;
    period_month: string;
    amount: number;
    kas_amount: number;
    cleanliness_amount: number;
    status: "unpaid";
  }[] = [];

  for (const period of validPeriods) {
    for (const house of occupiedHouses) {
      const joinedMonth =
        house.joined_at && /^\d{4}-\d{2}/.test(house.joined_at)
          ? house.joined_at.slice(0, 7)
          : "2024-06";

      // Iuran dimulai pada bulan warga bergabung ke paguyuban
      if (period < joinedMonth) continue;

      const key = `${house.id}:${period}`;
      if (!existingSet.has(key)) {
        const dues = calculateDuesAmounts(house.cleanliness_subscribed);
        missing.push({
          id: makeDuesId(house.block_number, period),
          house_id: house.id,
          period_month: period,
          amount: dues.amount,
          kas_amount: dues.kas_amount,
          cleanliness_amount: dues.cleanliness_amount,
          status: "unpaid",
        });
      }
    }
  }

  if (missing.length > 0) {
    await prisma.duesBill.createMany({
      data: missing,
      skipDuplicates: true,
    });
  }
}
