"use client";

import React, { useState } from "react";
import { UserCircle, KeyRound, Receipt, QrCode, CheckCircle2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockDuesBills, mockHouses, mockJimpitanLogs } from "@/lib/mock-data";
import { DEFAULT_WARGA_PASSWORD } from "@/lib/constants";
import { formatCurrency, formatPeriodMonth, getRoleName, getStatusBadgeColor, getStatusLabel, cn } from "@/lib/utils";

export default function ProfilPage() {
  const { user } = useAuth();
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpInfoMsg, setOtpInfoMsg] = useState<string | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const myHouse = user?.house || mockHouses.find((h) => h.id === user?.house_id);
  const myBills = mockDuesBills.filter((b) => b.house_id === user?.house_id).slice(-6).reverse();
  const myJimpitan = mockJimpitanLogs.filter((l) => l.house_id === user?.house_id);

  const handleRequestOtp = async () => {
    if (isSendingOtp) return;
    setOtpError(null);
    setResetDone(false);
    setOtpInfoMsg(null);
    setIsSendingOtp(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_otp",
          channel,
          identifier: user?.username || user?.email,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || "Gagal mengirim kode OTP.");
        return;
      }
      setOtpSent(true);
      setOtpInfoMsg(
        data.message ||
          `Kode OTP 6 digit telah dikirim via ${channel === "whatsapp" ? "WhatsApp" : "Email"} (berlaku 5 menit).`
      );
    } catch {
      setOtpError("Tidak dapat terhubung ke server untuk mengirim OTP.");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResetting) return;
    setOtpError(null);

    const cleanOtp = otpCode.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setOtpError("Kode OTP harus 6 digit angka.");
      return;
    }
    if (newPassword.length < 6) {
      setOtpError("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword === DEFAULT_WARGA_PASSWORD) {
      setOtpError(`Password baru tidak boleh sama dengan password default ("${DEFAULT_WARGA_PASSWORD}").`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setOtpError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setIsResetting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_reset",
          identifier: user?.username || user?.email,
          otp: cleanOtp,
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || "Gagal memperbarui password.");
        return;
      }
      setResetDone(true);
      setOtpSent(false);
      setOtpCode("");
      setNewPassword("");
      setConfirmPassword("");
      setOtpInfoMsg(null);
    } catch {
      setOtpError("Tidak dapat terhubung ke server.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Profil Saya & Kartu Digital</h1>
        <p className="text-sm text-muted-foreground">Informasi akun, riwayat iuran pribadi, dan keamanan akun mandiri</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Account Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserCircle className="w-5 h-5 text-primary" />
              Identitas Warga & Jabatan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Nama Lengkap</span>
              <span className="font-semibold">{user?.full_name}</span>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Blok / No. Rumah</span>
              <span className="font-semibold">{myHouse?.block_number || "-"}</span>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Jabatan Aktif</span>
              <span className="font-semibold text-primary">{user ? getRoleName(user.role) : "-"}</span>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Email</span>
              <span>{user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">No. WhatsApp</span>
              <span>{user?.phone_wa}</span>
            </div>
          </CardContent>
        </Card>

        {/* Self-Service Password Reset via OTP */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" />
              Reset Password Mandiri (OTP)
            </CardTitle>
            <CardDescription>
              Ganti password default atau pulihkan akun secara aman dengan verifikasi OTP 6 digit
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {otpError && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg p-3 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{otpError}</span>
              </div>
            )}

            {resetDone && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-lg p-3 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-green-600" />
                <span>Password baru berhasil disimpan! Gunakan password baru Anda pada login berikutnya.</span>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={channel === "whatsapp" ? "default" : "outline"}
                onClick={() => setChannel("whatsapp")}
              >
                Via WhatsApp
              </Button>
              <Button
                type="button"
                size="sm"
                variant={channel === "email" ? "default" : "outline"}
                onClick={() => setChannel("email")}
              >
                Via Email
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSendingOtp}
              onClick={handleRequestOtp}
            >
              {isSendingOtp
                ? "Mengirim Kode OTP..."
                : `Kirim Kode OTP ke ${channel === "whatsapp" ? user?.phone_wa || "-" : user?.email || "-"}`}
            </Button>

            {otpSent && (
              <form onSubmit={handleResetPassword} className="space-y-3 pt-2 border-t border-border">
                {otpInfoMsg && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                    {otpInfoMsg}
                  </p>
                )}
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Kode OTP (6 Digit)</label>
                  <Input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Masukkan 6 digit OTP..."
                    className="mt-1 font-mono"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Password Baru (Min. 6 karakter, bukan password default)
                  </label>
                  <div className="relative mt-1">
                    <Input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Masukkan password baru..."
                      className="pr-10"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                      aria-label="Lihat password"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Konfirmasi Password Baru</label>
                  <Input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Ulangi password baru..."
                    className="mt-1"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isResetting}>
                  {isResetting ? "Menyimpan..." : "Simpan Password Baru"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Kartu Iuran Digital */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Kartu Iuran Digital ({myHouse?.block_number})
            </CardTitle>
            <CardDescription>
              Paguyuban Perumahan Bukit Tentrem • Riwayat pembayaran iuran bulanan rumah Anda
            </CardDescription>
          </div>
          <BrandLogo size="sm" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {myBills.map((bill) => (
              <div key={bill.id} className="border border-border rounded-lg p-3 text-center">
                <p className="text-xs font-medium text-muted-foreground">{formatPeriodMonth(bill.period_month)}</p>
                <p className="text-sm font-bold mt-1">{formatCurrency(bill.amount)}</p>
                <span className={cn("inline-block text-[10px] px-2 py-0.5 rounded-full font-medium mt-2", getStatusBadgeColor(bill.status))}>
                  {getStatusLabel(bill.status)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Log Jimpitan Pribadi */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <QrCode className="w-5 h-5 text-primary" />
            Riwayat Jimpitan Rumah ({myHouse?.block_number})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {myJimpitan.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada catatan scan jimpitan untuk rumah ini.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {myJimpitan.map((log) => (
                <div key={log.id} className="flex justify-between py-2 border-b border-border last:border-0">
                  <span className="text-muted-foreground">{new Date(log.scanned_at).toLocaleString("id-ID")}</span>
                  <span className="font-semibold text-green-600">
                    {log.is_empty ? "Kosong" : formatCurrency(log.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
