import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog, SESSION_COOKIE_NAME } from "@/lib/server-auth";
import { signSessionToken } from "@/lib/security";
import { type UserRole } from "@/lib/types";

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

// Switch role demo (untuk pengujian antar hak akses)
export async function POST(req: Request) {
  try {
    const { role } = await req.json();
    const target = await prisma.user.findFirst({
      where: { role: role as UserRole, is_active: true },
      include: { house: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User dengan role tersebut tidak ditemukan" }, { status: 404 });
    }

    const res = NextResponse.json({ user: sanitizeUser(target) });
    res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(target.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: req.headers.get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error("Switch role error:", error);
    return NextResponse.json({ error: "Gagal mengganti role" }, { status: 500 });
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
