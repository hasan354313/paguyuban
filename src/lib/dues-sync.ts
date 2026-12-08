import { prisma } from "@/lib/prisma";
import { DUES_BREAKDOWN } from "@/lib/constants";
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
 * Menyelaraskan tagihan iuran bulanan untuk seluruh rumah berstatus occupied
 * pada periode YYYY-MM yang diminta (membuat tagihan unpaid yang belum ada).
 */
export async function syncDuesBillsForPeriods(periods: string[]): Promise<void> {
  const validPeriods = Array.from(
    new Set(periods.filter((p) => /^\d{4}-\d{2}$/.test(p)))
  );
  if (validPeriods.length === 0) return;

  const [occupiedHouses, existingBills] = await Promise.all([
    prisma.house.findMany({
      where: { status: "occupied" },
      select: { id: true, block_number: true },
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
      const key = `${house.id}:${period}`;
      if (!existingSet.has(key)) {
        missing.push({
          id: makeDuesId(house.block_number, period),
          house_id: house.id,
          period_month: period,
          amount: DUES_BREAKDOWN.total,
          kas_amount: DUES_BREAKDOWN.kas_warga,
          cleanliness_amount: DUES_BREAKDOWN.kebersihan,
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
