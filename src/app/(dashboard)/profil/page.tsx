"use client";

import React, { useState } from "react";
import { UserCircle, KeyRound, Receipt, QrCode, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockDuesBills, mockHouses, mockJimpitanLogs } from "@/lib/mock-data";
import { formatCurrency, formatPeriodMonth, getRoleName, getStatusBadgeColor, getStatusLabel, cn } from "@/lib/utils";

export default function ProfilPage() {
  const { user } = useAuth();
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetDone, setResetDone] = useState(false);

  const myHouse = mockHouses.find((h) => h.id === user?.house_id);
  const myBills = mockDuesBills.filter((b) => b.house_id === user?.house_id).slice(-6).reverse();
  const myJimpitan = mockJimpitanLogs.filter((l) => l.house_id === user?.house_id);

  const handleRequestOtp = () => {
    setOtpSent(true);
    setResetDone(false);
    alert(`Kode OTP dikirim via ${channel === "whatsapp" ? "WhatsApp" : "Email"} ke ${channel === "whatsapp" ? user?.phone_wa : user?.email} (Simulasi: 654321).`);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || !newPassword) return;
    setResetDone(true);
    setOtpSent(false);
    setOtpCode("");
    setNewPassword("");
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
            <CardDescription>Pemulihan akun mandiri tanpa ketergantungan Admin teknis</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {resetDone && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 text-green-800 dark:text-green-200 rounded-lg p-3 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Password berhasil diperbarui!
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

            <Button type="button" variant="outline" className="w-full" onClick={handleRequestOtp}>
              Kirim Kode OTP ke {channel === "whatsapp" ? user?.phone_wa : user?.email}
            </Button>

            {otpSent && (
              <form onSubmit={handleResetPassword} className="space-y-3 pt-2 border-t border-border">
                <Input
                  required
                  placeholder="Masukkan 6 digit OTP..."
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
                <Input
                  type="password"
                  required
                  placeholder="Password baru..."
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button type="submit" className="w-full">Simpan Password Baru</Button>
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
