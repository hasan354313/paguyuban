import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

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
    const cleanTitle = String(title || "").trim();
    const cleanContent = String(content || "").trim();
    if (!cleanTitle || !cleanContent) {
      return NextResponse.json({ error: "Judul dan isi pengumuman wajib diisi" }, { status: 400 });
    }

    const created = await prisma.announcement.create({
      data: {
        id: makeRecordId("INFO"),
        title: cleanTitle,
        content: cleanContent,
        created_by: actor.id,
        approved_by: actor.role === "ketua" ? actor.id : null,
      },
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "CREATE",
        tableName: "announcements",
        recordId: created.id,
        newValues: { title: created.title, approved_by: created.approved_by },
      });
    } catch {}

    return NextResponse.json({ announcement: created });
  } catch (error) {
    console.error("POST /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal membuat pengumuman" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    // Action 1: Edit pengumuman (Sekretaris atau Ketua)
    if (body.action === "update") {
      if (!["sekretaris", "ketua"].includes(actor.role)) {
        return NextResponse.json(
          { error: "Hanya Sekretaris atau Ketua yang dapat mengedit pengumuman" },
          { status: 403 }
        );
      }
      const { id, title, content } = body;
      const cleanTitle = String(title || "").trim();
      const cleanContent = String(content || "").trim();
      if (!id || !cleanTitle || !cleanContent) {
        return NextResponse.json({ error: "ID, judul, dan isi pengumuman wajib diisi" }, { status: 400 });
      }

      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json({ error: "Pengumuman tidak ditemukan" }, { status: 404 });
      }

      // Jika diedit oleh Sekretaris, status kembali menjadi Draft untuk disetujui ulang oleh Ketua
      const nextApprovedBy =
        actor.role === "sekretaris" ? null : existing.approved_by;

      const updated = await prisma.announcement.update({
        where: { id },
        data: {
          title: cleanTitle,
          content: cleanContent,
          approved_by: nextApprovedBy,
        },
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "UPDATE",
          tableName: "announcements",
          recordId: updated.id,
          oldValues: { title: existing.title, content: existing.content },
          newValues: { title: updated.title, content: updated.content, approved_by: updated.approved_by },
        });
      } catch {}

      return NextResponse.json({ announcement: updated });
    }

    // Action 2: Pengesahan pengumuman oleh Ketua atau Wakil
    if (!["ketua", "wakil"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Ketua atau Wakil yang dapat mengesahkan" }, { status: 403 });
    }

    const { id } = body;
    const updated = await prisma.announcement.update({
      where: { id },
      data: { approved_by: actor.id },
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "APPROVE",
        tableName: "announcements",
        recordId: updated.id,
        newValues: { approved_by: actor.id },
      });
    } catch {}

    return NextResponse.json({ announcement: updated });
  } catch (error) {
    console.error("PATCH /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal memperbarui pengumuman" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["sekretaris", "ketua"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Hanya Sekretaris atau Ketua yang dapat menghapus pengumuman" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID pengumuman wajib disertakan" }, { status: 400 });
    }

    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Pengumuman tidak ditemukan" }, { status: 404 });
    }

    await prisma.announcement.delete({ where: { id } });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "DELETE",
        tableName: "announcements",
        recordId: id,
        oldValues: { title: existing.title },
      });
    } catch {}

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("DELETE /api/pengumuman error:", error);
    return NextResponse.json({ error: "Gagal menghapus pengumuman" }, { status: 500 });
  }
}
