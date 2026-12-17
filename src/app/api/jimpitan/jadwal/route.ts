import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

export async function GET() {
  try {
    const [houses, schedules, users] = await Promise.all([
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
      prisma.patrolSchedule.findMany({ orderBy: { patrol_date: "desc" } }),
      prisma.user.findMany({ include: { house: true } }),
    ]);

    return NextResponse.json({
      houses,
      schedules,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/jimpitan/jadwal error:", error);
    return NextResponse.json({ error: "Gagal memuat jadwal ronda" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "sekretaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { patrol_date, user_id } = await req.json();
    const created = await prisma.patrolSchedule.create({
      data: {
        id: makeRecordId("JDW", String(patrol_date || "")),
        patrol_date,
        user_id,
        created_by: actor.id,
      },
    });

    return NextResponse.json({ schedule: created });
  } catch (error) {
    console.error("POST /api/jimpitan/jadwal error:", error);
    return NextResponse.json({ error: "Warga sudah terjadwal di tanggal tersebut atau input tidak valid" }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "sekretaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
    }

    await prisma.patrolSchedule.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/jimpitan/jadwal error:", error);
    return NextResponse.json({ error: "Gagal menghapus jadwal" }, { status: 500 });
  }
}
