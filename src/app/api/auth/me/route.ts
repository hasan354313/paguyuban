import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, SESSION_COOKIE_NAME } from "@/lib/server-auth";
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
