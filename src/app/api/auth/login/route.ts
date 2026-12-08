import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, sanitizeUser } from "@/lib/server-auth";
import { signSessionToken } from "@/lib/security";

export async function POST(req: Request) {
  try {
    const { identifier, password } = await req.json();
    if (!identifier || !password) {
      return NextResponse.json({ error: "Username/Email dan password wajib diisi" }, { status: 400 });
    }

    const q = String(identifier).trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: q }, { email: q }],
        is_active: true,
      },
      include: { house: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Username/email atau password salah" }, { status: 401 });
    }

    const valid = await bcrypt.compare(String(password), user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "Username/email atau password salah" }, { status: 401 });
    }

    const res = NextResponse.json({ user: sanitizeUser(user) });
    res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(user.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: req.headers.get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error("Login error:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P1001" || (error instanceof Error && error.message.includes("Can't reach database server"))) {
      return NextResponse.json(
        { error: "Database MySQL tidak merespons. Silakan restart MySQL di XAMPP Control Panel." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Gagal memproses login" }, { status: 500 });
  }
}
