import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser } from "@/lib/server-auth";
import { type PatrolAttendanceStatus } from "@/lib/types";

export async function GET() {
  try {
    const [attendances, users, houses] = await Promise.all([
      prisma.patrolAttendance.findMany({ orderBy: [{ patrol_date: "desc" }, { created_at: "desc" }] }),
      prisma.user.findMany({ include: { house: true } }),
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
    ]);

    return NextResponse.json({
      attendances,
      users: users.map(sanitizeUser),
      houses,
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
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { patrol_date, user_id, status, notes } = await req.json() as {
      patrol_date: string;
      user_id: string;
      status: PatrolAttendanceStatus;
      notes?: string;
    };

    const nowTime =
      status === "hadir"
        ? new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        : null;

    const record = await prisma.patrolAttendance.upsert({
      where: {
        patrol_date_user_id: { patrol_date, user_id },
      },
      update: {
        status,
        check_in_time: nowTime,
        notes: notes?.trim() || (status === "hadir" ? "Datang" : "-"),
        recorded_by: actor.id,
      },
      create: {
        patrol_date,
        user_id,
        status,
        check_in_time: nowTime,
        notes: notes?.trim() || (status === "hadir" ? "Datang" : "-"),
        recorded_by: actor.id,
      },
    });

    return NextResponse.json({ attendance: record });
  } catch (error) {
    console.error("POST /api/jimpitan/absensi error:", error);
    return NextResponse.json({ error: "Gagal menyimpan presensi" }, { status: 500 });
  }
}
