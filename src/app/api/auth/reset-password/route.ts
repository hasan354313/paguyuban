import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, writeAuditLog } from "@/lib/server-auth";
import { DEFAULT_WARGA_PASSWORD } from "@/lib/constants";
import { maskContact, sendOtpEmail } from "@/lib/otp-sender";
import { makeRecordId } from "@/lib/utils";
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
          where: { OR: [{ username: q }, { email: q }, { phone_wa: q }], is_active: true },
          include: { house: true },
        });
      }

      if (!targetUser) {
        return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
      }

      // Cooldown 30 detik antar permintaan OTP untuk mencegah spam
      const recentOtp = await prisma.otpVerification.findFirst({
        where: {
          user_id: targetUser.id,
          purpose: "reset_password",
          created_at: { gt: new Date(Date.now() - 30 * 1000) },
        },
        orderBy: { created_at: "desc" },
      });
      if (recentOtp) {
        return NextResponse.json(
          { error: "Tunggu 30 detik sebelum meminta kode OTP baru." },
          { status: 429 }
        );
      }

      if (body.channel === "whatsapp") {
        return NextResponse.json(
          { error: "Layanan OTP via WhatsApp sedang dinonaktifkan sementara. Silakan gunakan OTP via Email." },
          { status: 400 }
        );
      }

      if (!targetUser.email) {
        return NextResponse.json(
          { error: "Akun ini belum memiliki alamat email terdaftar." },
          { status: 400 }
        );
      }

      const channel: OtpChannel = "email";
      const otpPlain = String(crypto.randomInt(100000, 1000000));
      const otpHash = crypto.createHash("sha256").update(otpPlain).digest("hex");
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      // Kirim OTP melalui Email SMTP (OTP via WhatsApp dinonaktifkan sementara)
      const sendResult = await sendOtpEmail(targetUser.email, targetUser.full_name, otpPlain);

      if (!sendResult.ok) {
        return NextResponse.json({ error: sendResult.error }, { status: sendResult.status });
      }

      // Nonaktifkan OTP lama yang belum dipakai & simpan OTP baru hanya jika pengiriman berhasil
      await prisma.otpVerification.updateMany({
        where: {
          user_id: targetUser.id,
          purpose: "reset_password",
          used_at: null,
        },
        data: { used_at: new Date() },
      });

      await prisma.otpVerification.create({
        data: {
          id: makeRecordId("OTP"),
          user_id: targetUser.id,
          channel,
          purpose: "reset_password",
          otp_hash: otpHash,
          expires_at: expiresAt,
        },
      });

      const maskedTarget = maskContact("email", targetUser.email);

      return NextResponse.json({
        ok: true,
        maskedTarget,
        message: `Kode OTP 6 digit telah dikirim ke Email ${maskedTarget} (berlaku 5 menit).`,
      });
    }

    // Step 2: Confirm OTP & Reset Password
    if (body.action === "confirm_reset") {
      const current = await getCurrentUser();
      let targetUser = current;
      if (!targetUser && body.identifier) {
        const q = String(body.identifier).trim().toLowerCase();
        targetUser = await prisma.user.findFirst({
          where: { OR: [{ username: q }, { email: q }, { phone_wa: q }], is_active: true },
          include: { house: true },
        });
      }

      if (!targetUser) {
        return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
      }

      const newPassword = String(body.new_password || "");
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Password baru minimal 6 karakter." },
          { status: 400 }
        );
      }
      if (newPassword === DEFAULT_WARGA_PASSWORD) {
        return NextResponse.json(
          { error: `Password baru tidak boleh sama dengan password default ("${DEFAULT_WARGA_PASSWORD}").` },
          { status: 400 }
        );
      }

      const cleanOtp = String(body.otp || "").replace(/\D/g, "");
      if (cleanOtp.length !== 6) {
        return NextResponse.json({ error: "Kode OTP harus 6 digit angka." }, { status: 400 });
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
        return NextResponse.json({ error: "Batas percobaan OTP tercapai (maks 3 kali). Minta OTP baru." }, { status: 429 });
      }

      const inputHash = crypto.createHash("sha256").update(cleanOtp).digest("hex");
      const inputBuf = Buffer.from(inputHash);
      const storedBuf = Buffer.from(latestOtp.otp_hash);
      const isOtpMatch =
        inputBuf.length === storedBuf.length && crypto.timingSafeEqual(inputBuf, storedBuf);

      if (!isOtpMatch) {
        await prisma.otpVerification.update({
          where: { id: latestOtp.id },
          data: { attempts: { increment: 1 } },
        });
        return NextResponse.json({ error: "Kode OTP tidak sesuai" }, { status: 400 });
      }

      const newHash = await bcrypt.hash(newPassword, 10);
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

      try {
        await writeAuditLog({
          userId: targetUser.id,
          action: "RESET_PASSWORD",
          tableName: "users",
          recordId: targetUser.id,
          newValues: { via_otp: true, channel: latestOtp.channel },
        });
      } catch {}

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json({ error: "Gagal memproses reset password" }, { status: 500 });
  }
}
