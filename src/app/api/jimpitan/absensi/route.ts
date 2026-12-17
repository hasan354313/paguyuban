import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { getCurrentPeriodMonth } from "@/lib/dues-sync";
import { makeRecordId } from "@/lib/utils";
import { type PatrolAttendanceStatus, type PatrolDay } from "@/lib/types";

const RECAP_ROLES = new Set(["ketua", "wakil", "sekretaris"]);
const VALID_STATUSES = new Set<PatrolAttendanceStatus>(["hadir", "izin", "alfa"]);

export async function GET(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const monthParam = (searchParams.get("month") || "all").trim();
    const isValidMonth = /^\d{4}-\d{2}$/.test(monthParam);

    const [allDatesRows, attendances, users, houses] = await Promise.all([
      prisma.patrolAttendance.findMany({ select: { patrol_date: true } }),
      prisma.patrolAttendance.findMany({
        where: isValidMonth ? { patrol_date: { startsWith: monthParam } } : undefined,
        orderBy: [{ patrol_date: "desc" }, { created_at: "desc" }],
      }),
      prisma.user.findMany({
        where: { is_active: true },
        include: { house: true },
        orderBy: { full_name: "asc" },
      }),
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
    ]);

    // Daftar seluruh bulan yang memiliki catatan ronda + bulan berjalan agar warga dapat melihat bulan lalu
    const monthSet = new Set<string>([getCurrentPeriodMonth()]);
    for (const row of allDatesRows) {
      if (row.patrol_date && row.patrol_date.length >= 7) {
        monthSet.add(row.patrol_date.slice(0, 7));
      }
    }
    const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

    const canViewMonthlyRecap = RECAP_ROLES.has(actor.role);
    let monthlyMemberRecap: Array<{
      user_id: string;
      full_name: string;
      block_number: string;
      patrol_group: PatrolDay | null;
      hadir: number;
      izin: number;
      alfa: number;
      total: number;
      attendance_rate: number;
    }> | null = null;

    if (canViewMonthlyRecap) {
      const countsByUser = new Map<string, { hadir: number; izin: number; alfa: number }>();
      for (const att of attendances) {
        const entry = countsByUser.get(att.user_id) || { hadir: 0, izin: 0, alfa: 0 };
        if (att.status === "hadir") entry.hadir += 1;
        else if (att.status === "izin") entry.izin += 1;
        else entry.alfa += 1;
        countsByUser.set(att.user_id, entry);
      }

      const houseById = new Map(houses.map((h) => [h.id, h]));

      monthlyMemberRecap = users
        .filter((u) => {
          if (u.id === "usr-admin-scan" && !countsByUser.has(u.id)) return false;
          const h = houseById.get(u.house_id);
          return Boolean(h?.patrol_group || countsByUser.has(u.id));
        })
        .map((u) => {
          const h = houseById.get(u.house_id);
          const counts = countsByUser.get(u.id) || { hadir: 0, izin: 0, alfa: 0 };
          const total = counts.hadir + counts.izin + counts.alfa;
          const attendance_rate = total > 0 ? Math.round((counts.hadir / total) * 100) : 0;
          return {
            user_id: u.id,
            full_name: u.full_name,
            block_number: h?.block_number || "-",
            patrol_group: (h?.patrol_group as PatrolDay | null) ?? null,
            hadir: counts.hadir,
            izin: counts.izin,
            alfa: counts.alfa,
            total,
            attendance_rate,
          };
        })
        .sort((a, b) => {
          if (b.total !== a.total && (a.total === 0 || b.total === 0)) return b.total - a.total;
          if (b.attendance_rate !== a.attendance_rate) return b.attendance_rate - a.attendance_rate;
          return a.block_number.localeCompare(b.block_number);
        });
    }

    return NextResponse.json({
      attendances,
      users: users.map(sanitizeUser),
      houses,
      availableMonths,
      selectedMonth: isValidMonth ? monthParam : "all",
      canViewMonthlyRecap,
      monthlyMemberRecap,
    });
  } catch (error) {
    console.error("GET /api/jimpitan/absensi error:", error);
    return NextResponse.json({ error: "Gagal memuat presensi ronda" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "sekretaris"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Hanya Ketua atau Sekretaris yang dapat mencatat/mengoreksi presensi ronda" },
        { status: 403 }
      );
    }

    const { patrol_date, user_id, status, notes } = (await req.json()) as {
      patrol_date: string;
      user_id: string;
      status: PatrolAttendanceStatus;
      notes?: string;
    };

    const cleanDate = String(patrol_date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return NextResponse.json({ error: "Format tanggal ronda harus YYYY-MM-DD" }, { status: 400 });
    }
    if (!user_id) {
      return NextResponse.json({ error: "Anggota ronda wajib dipilih" }, { status: 400 });
    }
    if (!VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: "Status kehadiran tidak valid" }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: user_id } });
    if (!targetUser) {
      return NextResponse.json({ error: "Data warga/anggota tidak ditemukan" }, { status: 404 });
    }

    const nowTime =
      status === "hadir"
        ? new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        : null;

    const existing = await prisma.patrolAttendance.findUnique({
      where: {
        patrol_date_user_id: { patrol_date: cleanDate, user_id },
      },
    });

    const cleanNotes =
      notes?.trim() ||
      (status === "hadir" ? "Datang" : status === "izin" ? "Izin" : "Tanpa keterangan");

    const record = await prisma.patrolAttendance.upsert({
      where: {
        patrol_date_user_id: { patrol_date: cleanDate, user_id },
      },
      update: {
        status,
        check_in_time: nowTime,
        notes: cleanNotes,
        recorded_by: actor.id,
      },
      create: {
        id: makeRecordId("ABS", cleanDate),
        patrol_date: cleanDate,
        user_id,
        status,
        check_in_time: nowTime,
        notes: cleanNotes,
        recorded_by: actor.id,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: existing ? "UPDATE" : "CREATE",
      tableName: "patrol_attendances",
      recordId: record.id,
      oldValues: existing ? { status: existing.status, notes: existing.notes } : null,
      newValues: { patrol_date: cleanDate, user_id, status, notes: cleanNotes },
    });

    return NextResponse.json({ attendance: record });
  } catch (error) {
    console.error("POST /api/jimpitan/absensi error:", error);
    return NextResponse.json({ error: "Gagal menyimpan presensi ke database" }, { status: 500 });
  }
}
