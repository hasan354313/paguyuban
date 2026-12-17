import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

async function getActor() {
  return getCurrentUser();
}

const noteInclude = {
  host_house: true,
  creator: true,
  ketua_approver: true,
  wakil_approver: true,
  attendances: {
    orderBy: { block_number: "asc" as const },
  },
};

function sanitizeNote<
  T extends {
    creator?: Parameters<typeof sanitizeUser>[0] | null;
    ketua_approver?: Parameters<typeof sanitizeUser>[0] | null;
    wakil_approver?: Parameters<typeof sanitizeUser>[0] | null;
  }
>(note: T) {
  return {
    ...note,
    creator: note.creator ? sanitizeUser(note.creator) : null,
    ketua_approver: note.ketua_approver ? sanitizeUser(note.ketua_approver) : null,
    wakil_approver: note.wakil_approver ? sanitizeUser(note.wakil_approver) : null,
  };
}

export async function GET() {
  try {
    const [notes, houses, users] = await Promise.all([
      prisma.meetingNote.findMany({
        include: noteInclude,
        orderBy: [{ meeting_number: "desc" }, { created_at: "desc" }],
      }),
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
      prisma.user.findMany({ include: { house: true }, orderBy: { full_name: "asc" } }),
    ]);

    return NextResponse.json({
      notes: notes.map(sanitizeNote),
      houses,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/notulensi error:", error);
    return NextResponse.json({ error: "Gagal memuat data notulensi pertemuan" }, { status: 500 });
  }
}

interface AttendancePayload {
  house_id?: string | null;
  participant_name: string;
  block_number: string;
  status: string;
  notes?: string | null;
}

export async function POST(req: Request) {
  try {
    const actor = await getActor();
    if (!actor || !["sekretaris", "ketua"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Hanya Sekretaris atau Ketua yang dapat membuat notulensi pertemuan" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const meetingNumber = Number(body.meeting_number);
    const meetingDate = String(body.meeting_date || "").trim();
    const hostHouseId = body.host_house_id ? String(body.host_house_id) : null;
    let hostName = String(body.host_name || "").trim();
    const summary = String(body.summary || "").trim();
    const attendances: AttendancePayload[] = Array.isArray(body.attendances) ? body.attendances : [];

    if (!Number.isInteger(meetingNumber) || meetingNumber <= 0) {
      return NextResponse.json({ error: "Pertemuan ke- harus berupa angka positif" }, { status: 400 });
    }
    if (!meetingDate || !summary) {
      return NextResponse.json(
        { error: "Tanggal pertemuan dan hasil pertemuan wajib diisi" },
        { status: 400 }
      );
    }

    if (hostHouseId && !hostName) {
      const h = await prisma.house.findUnique({ where: { id: hostHouseId } });
      if (h) hostName = `${h.head_of_family} (Blok ${h.block_number})`;
    }
    if (!hostName) {
      return NextResponse.json({ error: "Tuan rumah pertemuan wajib dipilih atau diisi" }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const validHouses = await tx.house.findMany({ select: { id: true } });
      const validHouseIds = new Set(validHouses.map((h) => h.id));
      const safeHostHouseId = hostHouseId && validHouseIds.has(hostHouseId) ? hostHouseId : null;

      const note = await tx.meetingNote.create({
        data: {
          id: makeRecordId(`NOTULEN-${meetingNumber}`),
          meeting_number: meetingNumber,
          meeting_date: meetingDate,
          host_house_id: safeHostHouseId,
          host_name: hostName,
          summary,
          created_by: actor.id,
          status: "pending",
          attendances: {
            create: attendances.map((att) => ({
              id: makeRecordId("HADIR", meetingDate),
              house_id: att.house_id && validHouseIds.has(att.house_id) ? att.house_id : null,
              participant_name: String(att.participant_name || "").trim(),
              block_number: String(att.block_number || "-").trim(),
              status: ["hadir", "izin", "alfa"].includes(att.status) ? att.status : "hadir",
              notes: att.notes ? String(att.notes).trim() : null,
            })),
          },
        },
        include: noteInclude,
      });
      return note;
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "CREATE",
        tableName: "meeting_notes",
        recordId: created.id,
        newValues: {
          meeting_number: created.meeting_number,
          meeting_date: created.meeting_date,
          host_name: created.host_name,
          attendees_count: created.attendances.length,
        },
      });
    } catch (auditErr) {
      console.warn("Audit log warning:", auditErr);
    }

    return NextResponse.json({ note: sanitizeNote(created) });
  } catch (error) {
    console.error("POST /api/notulensi error:", error);
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.includes("meetingNote") && errMsg.includes("undefined")) {
      return NextResponse.json(
        { error: "Server perlu di-restart (npm run dev) agar tabel notulensi aktif di Prisma Client." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: `Gagal menyimpan notulensi pertemuan: ${errMsg.split("\n").pop() || errMsg}` },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { action, id } = body;

    if (!id) {
      return NextResponse.json({ error: "ID notulensi wajib disertakan" }, { status: 400 });
    }

    const existing = await prisma.meetingNote.findUnique({
      where: { id },
      include: { attendances: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Notulensi tidak ditemukan" }, { status: 404 });
    }

    if (action === "approve_ketua") {
      if (actor.role !== "ketua") {
        return NextResponse.json(
          { error: "Hanya Ketua Paguyuban yang berhak mengesahkan sebagai Ketua" },
          { status: 403 }
        );
      }
      const nextStatus = existing.approved_by_wakil ? "ratified" : "partial_approved";
      const updated = await prisma.meetingNote.update({
        where: { id },
        data: {
          approved_by_ketua: actor.id,
          approved_ketua_at: new Date(),
          status: nextStatus,
        },
        include: noteInclude,
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "APPROVE_KETUA",
          tableName: "meeting_notes",
          recordId: updated.id,
          newValues: { approved_by_ketua: actor.id, status: nextStatus },
        });
      } catch {}

      return NextResponse.json({ note: sanitizeNote(updated) });
    }

    if (action === "approve_wakil") {
      if (actor.role !== "wakil") {
        return NextResponse.json(
          { error: "Hanya Wakil Ketua yang berhak mengesahkan sebagai Wakil" },
          { status: 403 }
        );
      }
      const nextStatus = existing.approved_by_ketua ? "ratified" : "partial_approved";
      const updated = await prisma.meetingNote.update({
        where: { id },
        data: {
          approved_by_wakil: actor.id,
          approved_wakil_at: new Date(),
          status: nextStatus,
        },
        include: noteInclude,
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "APPROVE_WAKIL",
          tableName: "meeting_notes",
          recordId: updated.id,
          newValues: { approved_by_wakil: actor.id, status: nextStatus },
        });
      } catch {}

      return NextResponse.json({ note: sanitizeNote(updated) });
    }

    if (action === "update") {
      if (!["sekretaris", "ketua"].includes(actor.role)) {
        return NextResponse.json(
          { error: "Hanya Sekretaris atau Ketua yang dapat mengubah notulensi" },
          { status: 403 }
        );
      }

      const meetingNumber = Number(body.meeting_number);
      const meetingDate = String(body.meeting_date || "").trim();
      const hostHouseId = body.host_house_id ? String(body.host_house_id) : null;
      const hostName = String(body.host_name || "").trim();
      const summary = String(body.summary || "").trim();
      const attendances: AttendancePayload[] = Array.isArray(body.attendances) ? body.attendances : [];

      if (!Number.isInteger(meetingNumber) || meetingNumber <= 0 || !meetingDate || !hostName || !summary) {
        return NextResponse.json({ error: "Semua field utama notulensi wajib diisi" }, { status: 400 });
      }

      const summaryChanged = summary !== existing.summary;

      const updated = await prisma.$transaction(async (tx) => {
        const validHouses = await tx.house.findMany({ select: { id: true } });
        const validHouseIds = new Set(validHouses.map((h) => h.id));
        const safeHostHouseId = hostHouseId && validHouseIds.has(hostHouseId) ? hostHouseId : null;

        await tx.meetingAttendance.deleteMany({ where: { meeting_id: id } });
        return tx.meetingNote.update({
          where: { id },
          data: {
            meeting_number: meetingNumber,
            meeting_date: meetingDate,
            host_house_id: safeHostHouseId,
            host_name: hostName,
            summary,
            ...(summaryChanged
              ? {
                  approved_by_ketua: null,
                  approved_ketua_at: null,
                  approved_by_wakil: null,
                  approved_wakil_at: null,
                  status: "pending",
                }
              : {}),
            attendances: {
              create: attendances.map((att) => ({
                house_id: att.house_id && validHouseIds.has(att.house_id) ? att.house_id : null,
                participant_name: String(att.participant_name || "").trim(),
                block_number: String(att.block_number || "-").trim(),
                status: ["hadir", "izin", "alfa"].includes(att.status) ? att.status : "hadir",
                notes: att.notes ? String(att.notes).trim() : null,
              })),
            },
          },
          include: noteInclude,
        });
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "UPDATE",
          tableName: "meeting_notes",
          recordId: updated.id,
          oldValues: { meeting_number: existing.meeting_number, summary: existing.summary },
          newValues: { meeting_number: updated.meeting_number, summary: updated.summary, status: updated.status },
        });
      } catch {}

      return NextResponse.json({ note: sanitizeNote(updated) });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/notulensi error:", error);
    return NextResponse.json({ error: "Gagal memperbarui notulensi pertemuan" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await getActor();
    if (!actor || !["sekretaris", "ketua"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Hanya Sekretaris atau Ketua yang dapat menghapus notulensi" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID notulensi wajib disertakan" }, { status: 400 });
    }

    const existing = await prisma.meetingNote.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Notulensi tidak ditemukan" }, { status: 404 });
    }

    await prisma.meetingNote.delete({ where: { id } });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "DELETE",
        tableName: "meeting_notes",
        recordId: id,
        oldValues: {
          meeting_number: existing.meeting_number,
          meeting_date: existing.meeting_date,
          host_name: existing.host_name,
        },
      });
    } catch {}

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("DELETE /api/notulensi error:", error);
    return NextResponse.json({ error: "Gagal menghapus notulensi pertemuan" }, { status: 500 });
  }
}
