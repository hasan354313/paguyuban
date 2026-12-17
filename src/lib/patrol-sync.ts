import { type Prisma } from "@prisma/client";
import { makeRecordId } from "@/lib/utils";
import { type PatrolDay } from "@/lib/types";
import {
  getNextPatrolDateForGroup,
  getPatrolDayFromDateStr,
  getPatrolSessionInfo,
} from "@/lib/patrol-access";

/**
 * Menyelaraskan entri `patrol_schedules` milik seorang user berdasarkan `patrol_group` rumahnya.
 * Menghapus jadwal mendatang milik grup lama (jika berubah/dihapus) dan melakukan upsert jadwal tanggal terdekat untuk grup baru.
 */
export async function syncUserPatrolSchedule(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    patrolGroup: PatrolDay | null;
    previousPatrolGroup?: PatrolDay | null;
    isOccupied: boolean;
    actorId: string;
    now?: Date;
  }
): Promise<string | null> {
  const now = params.now ?? new Date();
  const { sessionDateStr } = getPatrolSessionInfo(now);

  if (
    params.previousPatrolGroup &&
    (params.previousPatrolGroup !== params.patrolGroup || !params.isOccupied)
  ) {
    const upcomingSchedules = await tx.patrolSchedule.findMany({
      where: {
        user_id: params.userId,
        patrol_date: { gte: sessionDateStr },
      },
    });
    const toDeleteIds = upcomingSchedules
      .filter((s) => getPatrolDayFromDateStr(s.patrol_date) === params.previousPatrolGroup)
      .map((s) => s.id);

    if (toDeleteIds.length > 0) {
      await tx.patrolSchedule.deleteMany({
        where: { id: { in: toDeleteIds } },
      });
    }
  }

  if (params.isOccupied && params.patrolGroup) {
    const targetDate = getNextPatrolDateForGroup(params.patrolGroup, now);
    await tx.patrolSchedule.upsert({
      where: {
        patrol_date_user_id: {
          patrol_date: targetDate,
          user_id: params.userId,
        },
      },
      update: {},
      create: {
        id: makeRecordId("JDW", targetDate),
        patrol_date: targetDate,
        user_id: params.userId,
        created_by: params.actorId,
      },
    });
    return targetDate;
  }

  return null;
}

/**
 * Menyelaraskan seluruh akun warga aktif di suatu rumah terhadap grup ronda mingguan rumah tersebut.
 */
export async function syncHousePatrolSchedules(
  tx: Prisma.TransactionClient,
  params: {
    houseId: string;
    patrolGroup: PatrolDay | null;
    previousPatrolGroup?: PatrolDay | null;
    isOccupied: boolean;
    actorId: string;
    now?: Date;
  }
): Promise<string | null> {
  const activeUsers = await tx.user.findMany({
    where: { house_id: params.houseId, is_active: true },
    select: { id: true },
  });

  let syncedDate: string | null = null;
  for (const u of activeUsers) {
    const date = await syncUserPatrolSchedule(tx, {
      userId: u.id,
      patrolGroup: params.patrolGroup,
      previousPatrolGroup: params.previousPatrolGroup,
      isOccupied: params.isOccupied,
      actorId: params.actorId,
      now: params.now,
    });
    if (date) syncedDate = date;
  }
  return syncedDate;
}

/**
 * Menyelaraskan semua rumah berpenghuni yang memiliki grup ronda mingguan dan akun aktif
 * ke dalam tabel `patrol_schedules` untuk siklus minggu berjalan.
 */
export async function syncAllWeeklyPatrolSchedules(
  tx: Prisma.TransactionClient,
  actorId: string,
  now: Date = new Date()
): Promise<number> {
  const houses = await tx.house.findMany({
    where: {
      status: "occupied",
      patrol_group: { not: null },
    },
    include: {
      users: {
        where: { is_active: true },
        select: { id: true },
      },
    },
  });

  let count = 0;
  for (const house of houses) {
    if (!house.patrol_group) continue;
    const targetDate = getNextPatrolDateForGroup(house.patrol_group as PatrolDay, now);
    for (const u of house.users) {
      await tx.patrolSchedule.upsert({
        where: {
          patrol_date_user_id: {
            patrol_date: targetDate,
            user_id: u.id,
          },
        },
        update: {},
        create: {
          id: makeRecordId("JDW", targetDate),
          patrol_date: targetDate,
          user_id: u.id,
          created_by: actorId,
        },
      });
      count += 1;
    }
  }
  return count;
}
