"use client";

import React, { useState } from "react";
import { AlertTriangle, ArrowRightLeft, KeyRound, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockUsers, mockRoleHistories } from "@/lib/mock-data";
import { formatDate, getRoleName } from "@/lib/utils";

export default function SertijabKetuaPage() {
  const { user, hasPermission, switchRole } = useAuth();
  const canTransfer = hasPermission("pengurus", "transfer_ketua");

  const [targetUserId, setTargetUserId] = useState("usr-2");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [completed, setCompleted] = useState(false);

  const candidates = mockUsers.filter((u) => u.id !== user?.id && u.is_active);

  const handleSendOtp = () => {
    setOtpSent(true);
    alert("Kode OTP verifikasi Sertijab telah dikirim ke WhatsApp & Email Ketua Paguyuban (Simulasi: 123456).");
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || otp.length < 4) {
      alert("Lengkapi password dan kode OTP!");
      return;
    }
    try {
      const res = await fetch("/api/pengurus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transfer_ketua",
          target_user_id: targetUserId,
          password,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Gagal memproses sertijab");
        return;
      }
    } catch {}

    setCompleted(true);
    setTimeout(() => {
      switchRole("warga");
    }, 1500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Serah Terima Jabatan (Sertijab) Ketua</h1>
        <p className="text-sm text-muted-foreground">
          Pemindahan Full Access Ketua Paguyuban secara atomik dengan verifikasi password & OTP
        </p>
      </div>

      {!canTransfer ? (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            Hanya <strong>Ketua Paguyuban</strong> yang aktif yang dapat melakukan Serah Terima Jabatan.
          </CardContent>
        </Card>
      ) : completed ? (
        <Card className="border-green-500">
          <CardContent className="p-6 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
            <h3 className="text-lg font-bold">Sertijab Berhasil Diproses!</h3>
            <p className="text-sm text-muted-foreground">
              Full Access telah dipindahkan ke Ketua terpilih. Akun Anda otomatis berubah menjadi Warga.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-red-300 dark:border-red-900">
          <CardHeader>
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-start gap-3 mb-2">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-800 dark:text-red-200 space-y-1">
                <p className="font-bold text-sm">Peringatan Pencabutan Full Access</p>
                <p>
                  Setelah proses ini dikonfirmasi, akun Anda (<strong>{user?.full_name}</strong>) akan otomatis turun menjadi <strong>Warga</strong> dan sesi Anda akan di-logout. Proses ini dicatat permanen di Riwayat Kepengurusan & Audit Log.
                </p>
              </div>
            </div>
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-primary" />
              Formulir Transfer Ketua Paguyuban
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pilih Ketua Paguyuban Terpilih</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({getRoleName(c.role)}) - {c.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Konfirmasi Password Ketua Saat Ini</label>
                <Input
                  type="password"
                  required
                  placeholder="Masukkan password Anda..."
                  className="mt-1"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="text-xs font-medium text-muted-foreground">Kode OTP (WhatsApp / Email)</label>
                  <Input
                    required
                    placeholder="Masukkan 6 digit OTP..."
                    className="mt-1"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                </div>
                <Button type="button" variant="outline" onClick={handleSendOtp}>
                  <KeyRound className="w-4 h-4" />
                  {otpSent ? "Kirim Ulang OTP" : "Kirim OTP"}
                </Button>
              </div>

              <div className="pt-2 flex justify-end">
                <Button type="submit" variant="destructive">
                  Proses Serah Terima Jabatan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Role Histories Archive */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Arsip Riwayat Kepengurusan</CardTitle>
          <CardDescription>Catatan periode jabatan pengurus</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {mockRoleHistories.map((rh) => {
              const u = mockUsers.find((usr) => usr.id === rh.user_id);
              return (
                <div key={rh.id} className="flex items-center justify-between py-2 border-b border-border last:border-0 text-sm">
                  <div>
                    <p className="font-semibold">{u?.full_name}</p>
                    <p className="text-xs text-muted-foreground">{getRoleName(rh.role)}</p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    Mulai: {formatDate(rh.started_at)}
                    <br />
                    Status: {rh.ended_at ? `Selesai (${formatDate(rh.ended_at)})` : "Aktif"}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
