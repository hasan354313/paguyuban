import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/server-auth";
import { type OtpChannel } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // Step 1: Request OTP
    if (body.action === "request_otp") {
      const current = await getCurrentUser();
      let targetUser = current;

      if (!targetUser && body.identifier) {
        const q = String(body.identifier).trim().toLowerCase();
        targetUser = await prisma.user.findFirst({
          where: { OR: [{ username: q }, { email: q }, { phone_wa: q }] },
          include: { house: true },
        });
      }

      if (!targetUser) {
        return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
      }

      const otpPlain = String(Math.floor(100000 + Math.random() * 900000));
      const otpHash = crypto.createHash("sha256").update(otpPlain).digest("hex");
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await prisma.otpVerification.create({
        data: {
          user_id: targetUser.id,
          channel: (body.channel as OtpChannel) || "whatsapp",
          purpose: "reset_password",
          otp_hash: otpHash,
          expires_at: expiresAt,
        },
      });

      // Di production, otpPlain dikirim via gateway WhatsApp/Email (tidak dikembalikan ke response).
      // Untuk simulasi pengembangan, sertakan info masked.
      return NextResponse.json({
        ok: true,
        message: `OTP dikirim via ${body.channel || "whatsapp"}`,
        devOtpPreview: process.env.NODE_ENV !== "production" ? otpPlain : undefined,
      });
    }

    // Step 2: Confirm OTP & Reset Password
    if (body.action === "confirm_reset") {
      const current = await getCurrentUser();
      let targetUser = current;
      if (!targetUser && body.identifier) {
        const q = String(body.identifier).trim().toLowerCase();
        targetUser = await prisma.user.findFirst({
          where: { OR: [{ username: q }, { email: q }, { phone_wa: q }] },
          include: { house: true },
        });
      }

      if (!targetUser) {
        return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
      }

      const latestOtp = await prisma.otpVerification.findFirst({
        where: {
          user_id: targetUser.id,
          purpose: "reset_password",
          used_at: null,
        },
        orderBy: { created_at: "desc" },
      });

      if (!latestOtp || latestOtp.expires_at < new Date()) {
        return NextResponse.json({ error: "Kode OTP kedaluwarsa atau belum diminta" }, { status: 400 });
      }

      if (latestOtp.attempts >= 3) {
        return NextResponse.json({ error: "Batas percobaan OTP tercapai (maks 3 kali)" }, { status: 429 });
      }

      const inputHash = crypto.createHash("sha256").update(String(body.otp)).digest("hex");
      if (inputHash !== latestOtp.otp_hash) {
        await prisma.otpVerification.update({
          where: { id: latestOtp.id },
          data: { attempts: { increment: 1 } },
        });
        return NextResponse.json({ error: "Kode OTP tidak sesuai" }, { status: 400 });
      }

      const newHash = await bcrypt.hash(String(body.new_password), 10);
      await prisma.$transaction([
        prisma.otpVerification.update({
          where: { id: latestOtp.id },
          data: { used_at: new Date() },
        }),
        prisma.user.update({
          where: { id: targetUser.id },
          data: { password_hash: newHash },
        }),
      ]);

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json({ error: "Gagal memproses reset password" }, { status: 500 });
  }
}
