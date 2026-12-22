import { type Prisma } from "@prisma/client";
import { generateUsername } from "@/lib/utils";

type DbClient = Prisma.TransactionClient;

/** Menghasilkan username login unik dari nama warga dan blok rumah. */
export async function resolveUniqueUsername(
  db: DbClient,
  fullName: string,
  blockNumber: string,
  excludeUserId?: string
): Promise<string> {
  const base = generateUsername(fullName, blockNumber).slice(0, 72) || "warga";
  let candidate = base;
  let seq = 2;

  while (true) {
    const existing = await db.user.findFirst({
      where: {
        username: candidate,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { id: true },
    });
    if (!existing) return candidate;
    const suffix = `.${seq}`;
    candidate = `${base.slice(0, 80 - suffix.length)}${suffix}`;
    seq += 1;
  }
}

/** Menyinkronkan nama warga dan blok rumah ke notulensi pertemuan terkait. */
export async function syncHouseIdentityInMeetings(
  db: DbClient,
  params: {
    houseId: string;
    oldName: string;
    newName: string;
    newBlock: string;
  }
): Promise<void> {
  await db.meetingNote.updateMany({
    where: { host_house_id: params.houseId },
    data: { host_name: `${params.newName} (Blok ${params.newBlock})` },
  });

  await db.meetingAttendance.updateMany({
    where: {
      house_id: params.houseId,
      participant_name: params.oldName,
    },
    data: {
      participant_name: params.newName,
      block_number: params.newBlock,
    },
  });
}
