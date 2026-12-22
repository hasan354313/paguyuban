"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowRightLeft, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { formatDate, getRoleName } from "@/lib/utils";
import { type RoleHistory, type User } from "@/lib/types";

export default function SertijabKetuaPage() {
  const { user, hasPermission, updateUserState } = useAuth();
  const canTransfer = hasPermission("pengurus", "transfer_ketua");

  const [usersList, setUsersList] = useState<User[]>([]);
  const [roleHistories, setRoleHistories] = useState<RoleHistory[]>([]);
  const [targetUserId, setTargetUserId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    fetch("/api/pengurus")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const loadedUsers: User[] = data.users || [];
        setUsersList(loadedUsers);
        setRoleHistories(data.roleHistories || []);
        const firstCandidate = loadedUsers.find((u) => u.id !== user?.id && u.is_active);
        if (firstCandidate) {
          setTargetUserId((prev) => prev || firstCandidate.id);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const candidates = usersList.filter((u) => u.id !== user?.id && u.is_active);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId || !password || !confirmed) {
      alert("Lengkapi kandidat Ketua, password, dan centang konfirmasi serah terima!");
      return;
    }
    setSubmitting(true);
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
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Gagal memproses sertijab");
        return;
      }

      setCompleted(true);
      setTimeout(() => {
        if (data.user) {
          updateUserState(data.user);
        }
      }, 1500);
    } catch {
      alert("Terjadi kesalahan saat menghubungi server.");
    } finally {
      setSubmitting(false);
    }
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
                  Setelah proses ini dikonfirmasi, akun Anda (<strong>{user?.full_name}</strong>) akan otomatis turun menjadi <strong>Warga</strong>. Proses ini dicatat permanen di Riwayat Kepengurusan & Audit Log.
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

              <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-input"
                />
                <span>
                  Saya menyadari tindakan ini memindahkan penuh hak akses Ketua Paguyuban kepada warga terpilih di atas.
                </span>
              </label>

              <div className="pt-2 flex justify-end">
                <Button type="submit" variant="destructive" disabled={submitting || !targetUserId || !confirmed}>
                  {submitting ? "Memproses..." : "Proses Serah Terima Jabatan"}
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
            {roleHistories.map((rh) => {
              const u = usersList.find((usr) => usr.id === rh.user_id);
              return (
                <div key={rh.id} className="flex items-center justify-between py-2 border-b border-border last:border-0 text-sm">
                  <div>
                    <p className="font-semibold">{u?.full_name || rh.user_id}</p>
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
