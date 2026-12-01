import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser } from "@/lib/server-auth";

export async function GET() {
  try {
    const [announcements, users] = await Promise.all([
      prisma.announcement.findMany({ orderBy: { published_at: "desc" } }),
      prisma.user.findMany({ include: { house: true } }),
    ]);

    return NextResponse.json({
      announcements,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal memuat pengumuman" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "sekretaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { title, content } = await req.json();
    const created = await prisma.announcement.create({
      data: {
        title: String(title).trim(),
        content: String(content).trim(),
        created_by: actor.id,
        approved_by: actor.role === "ketua" ? actor.id : null,
      },
    });

    return NextResponse.json({ announcement: created });
  } catch (error) {
    console.error("POST /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal membuat pengumuman" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "wakil"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Ketua atau Wakil yang dapat mengesahkan" }, { status: 403 });
    }

    const { id } = await req.json();
    const updated = await prisma.announcement.update({
      where: { id },
      data: { approved_by: actor.id },
    });

    return NextResponse.json({ announcement: updated });
  } catch (error) {
    console.error("PATCH /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal mengesahkan pengumuman" }, { status: 500 });
  }
}
