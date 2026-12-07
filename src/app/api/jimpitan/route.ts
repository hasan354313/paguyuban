import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { type PatrolAttendanceStatus } from "@/lib/types";

export async function GET() {
  try {
    const [sessions, logs, users, houses, attendances] = await Promise.all([
      prisma.jimpitanSession.findMany({ orderBy: { patrol_date: "desc" } }),
      prisma.jimpitanLog.findMany({
        include: { house: true },
        orderBy: { scanned_at: "desc" },
      }),
      prisma.user.findMany({ include: { house: true } }),
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
      prisma.patrolAttendance.findMany({
        include: { user: { include: { house: true } } },
        orderBy: { created_at: "desc" },
      }),
    ]);

    return NextResponse.json({
      sessions,
      logs,
      users: users.map(sanitizeUser),
      houses,
      attendances: attendances.map((a) => ({
        ...a,
        user: a.user ? sanitizeUser(a.user) : undefined,
      })),
    });
  } catch (error) {
    console.error("GET /api/jimpitan error:", error);
    return NextResponse.json({ error: "Gagal memuat data jimpitan" }, { status: 500 });
  }
}

// Tutup Sesi Ronda + Simpan Log Scan + Simpan Absensi Anggota secara atomik
export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { patrol_date, scanned_entries, attendances } = body as {
      patrol_date: string;
      scanned_entries: { houseId: string; amount: number; isEmpty: boolean }[];
      attendances: { houseId: string; status: PatrolAttendanceStatus; notes: string }[];
    };

    const totalAmount = scanned_entries.reduce((sum, e) => sum + (e.isEmpty ? 0 : e.amount), 0);
    const nowTime = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    const session = await prisma.$transaction(async (tx) => {
      // 1. Upsert JimpitanSession ke waiting_handover
      const createdSession = await tx.jimpitanSession.upsert({
        where: { patrol_date },
        update: {
          closed_by: actor.id,
          total_amount: totalAmount,
          status: "waiting_handover",
        },
        create: {
          patrol_date,
          closed_by: actor.id,
          total_amount: totalAmount,
          status: "waiting_handover",
        },
      });

      // 2. Simpan JimpitanLog (anti-duplikasi via unique session_id + house_id)
      for (const entry of scanned_entries) {
        await tx.jimpitanLog.upsert({
          where: {
            session_id_house_id: {
              session_id: createdSession.id,
              house_id: entry.houseId,
            },
          },
          update: {
            amount: entry.isEmpty ? 0 : entry.amount,
            is_empty: entry.isEmpty,
            scanned_by: actor.id,
          },
          create: {
            session_id: createdSession.id,
            house_id: entry.houseId,
            scanned_by: actor.id,
            amount: entry.isEmpty ? 0 : entry.amount,
            is_empty: entry.isEmpty,
          },
        });
      }

      // 3. Simpan PatrolAttendance untuk masing-masing anggota yang diabsen
      for (const att of attendances) {
        const memberUser = await tx.user.findFirst({ where: { house_id: att.houseId } });
        if (!memberUser) continue;
        await tx.patrolAttendance.upsert({
          where: {
            patrol_date_user_id: {
              patrol_date,
              user_id: memberUser.id,
            },
          },
          update: {
            status: att.status,
            check_in_time: att.status === "hadir" ? nowTime : null,
            notes: att.notes || (att.status === "hadir" ? "Datang" : att.status === "izin" ? "Izin" : "Tanpa keterangan"),
            recorded_by: actor.id,
          },
          create: {
            patrol_date,
            user_id: memberUser.id,
            status: att.status,
            check_in_time: att.status === "hadir" ? nowTime : null,
            notes: att.notes || (att.status === "hadir" ? "Datang" : att.status === "izin" ? "Izin" : "Tanpa keterangan"),
            recorded_by: actor.id,
          },
        });
      }

      return createdSession;
    });

    await writeAuditLog({
      userId: actor.id,
      action: "CREATE",
      tableName: "jimpitan_sessions",
      recordId: session.id,
      newValues: { patrol_date, total_amount: totalAmount, status: "waiting_handover" },
    });

    return NextResponse.json({ session });
  } catch (error) {
    console.error("POST /api/jimpitan error:", error);
    return NextResponse.json({ error: "Gagal menutup sesi ronda" }, { status: 500 });
  }
}

// Verifikasi Setoran Jimpitan oleh Bendahara -> otomatis masuk ke Buku Kas Umum
export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "bendahara"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Bendahara atau Ketua yang dapat memverifikasi setoran" }, { status: 403 });
    }

    const { session_id } = await req.json();
    const existing = await prisma.jimpitanSession.findUnique({ where: { id: session_id } });
    if (!existing) {
      return NextResponse.json({ error: "Sesi tidak ditemukan" }, { status: 404 });
    }
    if (existing.status === "verified") {
      return NextResponse.json({ error: "Sesi sudah diverifikasi" }, { status: 400 });
    }

    const verified = await prisma.$transaction(async (tx) => {
      const updated = await tx.jimpitanSession.update({
        where: { id: session_id },
        data: {
          status: "verified",
          verified_by: actor.id,
          verified_at: new Date(),
        },
      });

      if (updated.total_amount > 0) {
        await tx.cashTransaction.create({
          data: {
            category_id: 2, // Jimpitan Ronda
            type: "income",
            amount: updated.total_amount,
            description: `Setoran Jimpitan Ronda (${updated.patrol_date})`,
            status: "approved",
            reference_type: "jimpitan",
            reference_id: updated.id,
            created_by: actor.id,
            approved_by: actor.id,
            transaction_date: updated.patrol_date,
          },
        });
      }

      return updated;
    });

    await writeAuditLog({
      userId: actor.id,
      action: "APPROVE",
      tableName: "jimpitan_sessions",
      recordId: verified.id,
      oldValues: { status: existing.status },
      newValues: { status: "verified", total_amount: verified.total_amount },
    });

    return NextResponse.json({ session: verified });
  } catch (error) {
    console.error("PATCH /api/jimpitan error:", error);
    return NextResponse.json({ error: "Gagal memverifikasi setoran" }, { status: 500 });
  }
}
