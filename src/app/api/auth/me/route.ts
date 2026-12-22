import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({ user: sanitizeUser(user) });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json({ user: null });
  }
}

// Perbarui email akun sendiri (sinkron ke tabel users -> tampil di Data Warga Ketua & OTP Reset Password)
export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const cleanEmail = String(body.email || "").trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid (contoh: nama@gmail.com)" },
        { status: 400 }
      );
    }

    if (cleanEmail === actor.email.toLowerCase()) {
      return NextResponse.json({ user: sanitizeUser(actor) });
    }

    const existing = await prisma.user.findFirst({
      where: {
        email: cleanEmail,
        id: { not: actor.id },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Alamat email tersebut sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: actor.id },
      data: { email: cleanEmail },
      include: { house: true },
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "UPDATE",
        tableName: "users",
        recordId: actor.id,
        oldValues: { email: actor.email },
        newValues: { email: cleanEmail },
      });
    } catch {}

    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json({ error: "Gagal memperbarui alamat email" }, { status: 500 });
  }
}
