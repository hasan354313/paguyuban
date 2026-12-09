import nodemailer from "nodemailer";
import { APP_NAME, APP_SHORT_NAME } from "@/lib/constants";

export function maskContact(channel: "whatsapp" | "email", value: string): string {
  const v = value.trim();
  if (!v) return "-";
  if (channel === "email" && v.includes("@")) {
    const [local, domain] = v.split("@");
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
  }
  const digits = v.replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)}****${digits.slice(-4)}`;
  }
  return `${v.slice(0, 2)}****`;
}

function normalizeWaTarget(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export async function sendOtpEmail(
  toEmail: string,
  fullName: string,
  otpCode: string
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return {
      ok: false,
      status: 503,
      error: "Layanan Email SMTP belum dikonfigurasi di server (.env: SMTP_HOST, SMTP_USER, SMTP_PASS).",
    };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const from = process.env.SMTP_FROM || `${APP_NAME} <${user}>`;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: toEmail,
      subject: `[${APP_SHORT_NAME}] Kode OTP Reset Password Anda`,
      text: [
        `Halo ${fullName},`,
        "",
        `Kode OTP untuk mengganti password akun ${APP_NAME} Anda adalah: ${otpCode}`,
        "Kode ini berlaku selama 5 menit. Jangan berikan kode ini kepada siapa pun.",
        "",
        `Salam,`,
        `Pengurus ${APP_NAME}`,
      ].join("\n"),
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 8px;color:#0f2942;">${APP_NAME} (${APP_SHORT_NAME})</h2>
          <p style="color:#334155;font-size:14px;">Halo <strong>${fullName}</strong>,</p>
          <p style="color:#334155;font-size:14px;">Gunakan kode OTP berikut untuk mengganti password akun Anda:</p>
          <div style="margin:20px 0;padding:16px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;text-align:center;">
            <span style="font-size:28px;font-weight:800;letter-spacing:6px;color:#0f2942;font-family:monospace;">${otpCode}</span>
          </div>
          <p style="color:#64748b;font-size:12px;">Kode ini berlaku selama <strong>5 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
        </div>
      `,
    });
    return { ok: true };
  } catch (err) {
    console.error("SMTP OTP send error:", err);
    return {
      ok: false,
      status: 502,
      error: "Gagal mengirim email OTP. Periksa konfigurasi SMTP server.",
    };
  }
}

export async function sendOtpWhatsApp(
  phoneWa: string,
  fullName: string,
  otpCode: string
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const gatewayUrl = process.env.WA_GATEWAY_URL;
  const gatewayToken = process.env.WA_GATEWAY_TOKEN;

  if (!gatewayUrl || !gatewayToken) {
    return {
      ok: false,
      status: 503,
      error: "Gateway WhatsApp belum dikonfigurasi di server (.env: WA_GATEWAY_URL, WA_GATEWAY_TOKEN).",
    };
  }

  const target = normalizeWaTarget(phoneWa);
  if (!target) {
    return {
      ok: false,
      status: 400,
      error: "Nomor WhatsApp akun tidak valid atau belum terdaftar.",
    };
  }

  const message = [
    `*${APP_NAME} (${APP_SHORT_NAME})*`,
    "",
    `Halo *${fullName}*,`,
    `Kode OTP Anda untuk ganti password adalah: *${otpCode}*`,
    "",
    "_Berlaku 5 menit. Jangan berikan kode ini kepada siapa pun._",
  ].join("\n");

  try {
    const res = await fetch(gatewayUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: gatewayToken,
      },
      body: JSON.stringify({
        target,
        phone: target,
        message,
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: `Gateway WhatsApp menolak pengiriman (HTTP ${res.status}).`,
      };
    }
    return { ok: true };
  } catch (err) {
    console.error("WhatsApp OTP send error:", err);
    return {
      ok: false,
      status: 502,
      error: "Tidak dapat terhubung ke Gateway WhatsApp.",
    };
  }
}
