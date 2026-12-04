"use client";

import React, { useState, useEffect } from "react";
import {
  CheckCircle2, Clock, XCircle, Plus, Search, Users
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockPatrolAttendances, mockUsers, mockHouses } from "@/lib/mock-data";
import { type PatrolAttendance, type PatrolAttendanceStatus, type User, type House } from "@/lib/types";
import { formatDate, cn, generateId, getRoleName } from "@/lib/utils";

const attendanceBadgeMap: Record<PatrolAttendanceStatus, { label: string; className: string }> = {
  hadir: { label: "Datang", className: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200" },
  izin: { label: "Izin", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200" },
  alfa: { label: "Tanpa Keterangan", className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200" },
};

export default function AbsensiRondaPage() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("jimpitan", "manage_schedule");

  const [attendances, setAttendances] = useState<PatrolAttendance[]>(mockPatrolAttendances);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setFormDate(today);
    fetch("/api/jimpitan/absensi")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.attendances)) setAttendances(data.attendances);
        if (Array.isArray(data?.users)) setUsersList(data.users);
        if (Array.isArray(data?.houses)) setHousesList(data.houses);
      })
      .catch(() => {});
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PatrolAttendanceStatus>("all");
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formDate, setFormDate] = useState("2024-11-25");
  const [formUserId, setFormUserId] = useState("usr-8");
  const [formStatus, setFormStatus] = useState<PatrolAttendanceStatus>("hadir");
  const [formNotes, setFormNotes] = useState("");

  const getUser = (uid: string) => usersList.find((u) => u.id === uid);
  const getHouseBlock = (houseId?: string) => {
    if (!houseId) return "-";
    return housesList.find((h) => h.id === houseId)?.block_number || "-";
  };

  const filtered = attendances.filter((a) => {
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (searchQuery) {
      const u = getUser(a.user_id);
      const block = getHouseBlock(u?.house_id);
      const q = searchQuery.toLowerCase();
      return (
        u?.full_name.toLowerCase().includes(q) ||
        block.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalHadir = attendances.filter((a) => a.status === "hadir").length;
  const totalIzin = attendances.filter((a) => a.status === "izin").length;
  const totalAlfa = attendances.filter((a) => a.status === "alfa").length;
  const attendanceRate = attendances.length > 0 ? Math.round((totalHadir / attendances.length) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const res = await fetch("/api/jimpitan/absensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patrol_date: formDate,
          user_id: formUserId,
          status: formStatus,
          notes: formNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.attendance) {
          setAttendances((prev) => {
            const idx = prev.findIndex((a) => a.patrol_date === formDate && a.user_id === formUserId);
            if (idx >= 0) return prev.map((a, i) => (i === idx ? data.attendance : a));
            return [data.attendance, ...prev];
          });
          setShowForm(false);
          setFormNotes("");
          return;
        }
      }
    } catch {}

    const nowTime =
      formStatus === "hadir"
        ? new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        : null;

    const existingIdx = attendances.findIndex(
      (a) => a.patrol_date === formDate && a.user_id === formUserId
    );

    if (existingIdx >= 0) {
      setAttendances((prev) =>
        prev.map((a, idx) =>
          idx === existingIdx
            ? {
                ...a,
                status: formStatus,
                check_in_time: nowTime,
                notes: formNotes || a.notes,
                recorded_by: user?.id || "usr-3",
              }
            : a
        )
      );
    } else {
      const newRecord: PatrolAttendance = {
        id: `pa-${generateId()}`,
        patrol_date: formDate,
        user_id: formUserId,
        status: formStatus,
        check_in_time: nowTime,
        notes: formNotes.trim() || (formStatus === "hadir" ? "Hadir" : "-"),
        recorded_by: user?.id || "usr-3",
      };
      setAttendances((prev) => [newRecord, ...prev]);
    }

    setShowForm(false);
    setFormNotes("");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Hasil Presensi Ronda</h1>
          <p className="text-sm text-muted-foreground">
            Absensi dicatat oleh petugas saat penutupan sesi ronda — ditampilkan transparan untuk seluruh hak akses ({user ? getRoleName(user.role) : ""})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <Button size="sm" onClick={() => setShowForm(!showForm)}>
              <Plus className="w-4 h-4" />
              {showForm ? "Tutup Form" : "Input / Koreksi Presensi"}
            </Button>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Hadir</p>
              <p className="text-xl font-bold text-green-600">{totalHadir}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Izin</p>
              <p className="text-xl font-bold text-yellow-600">{totalIzin}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tanpa Keterangan</p>
              <p className="text-xl font-bold text-red-600">{totalAlfa}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tingkat Kehadiran</p>
              <p className="text-xl font-bold text-blue-600">{attendanceRate}%</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Form Input Presensi (Ketua / Sekretaris) */}
      {showForm && canManage && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Catat / Perbarui Presensi Petugas Ronda</CardTitle>
            <CardDescription>Dikelola oleh Sekretaris atau Ketua Paguyuban</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Tanggal Ronda</label>
                <Input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nama Warga / Petugas</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={formUserId}
                  onChange={(e) => setFormUserId(e.target.value)}
                >
                  {mockUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} (Blok {getHouseBlock(u.house_id)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status Kehadiran</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as PatrolAttendanceStatus)}
                >
                  <option value="hadir">Hadir</option>
                  <option value="izin">Izin</option>
                  <option value="alfa">Alfa (Tanpa Keterangan)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Keterangan / Catatan</label>
                <Input
                  placeholder="Contoh: Hadir tepat waktu / Izin dinas luar..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Presensi</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          <Button variant={statusFilter === "all" ? "default" : "outline"} size="sm" onClick={() => setStatusFilter("all")}>
            Semua
          </Button>
          <Button variant={statusFilter === "hadir" ? "default" : "outline"} size="sm" onClick={() => setStatusFilter("hadir")}>
            Hadir
          </Button>
          <Button variant={statusFilter === "izin" ? "default" : "outline"} size="sm" onClick={() => setStatusFilter("izin")}>
            Izin
          </Button>
          <Button variant={statusFilter === "alfa" ? "default" : "outline"} size="sm" onClick={() => setStatusFilter("alfa")}>
            Tanpa Keterangan
          </Button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Cari nama, blok, catatan..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Attendance Table - Visible to ALL Roles */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hasil Presensi Ronda ({filtered.length} Catatan)</CardTitle>
          <CardDescription>
            Semua pengurus dan warga dapat memantau rekap kehadiran ronda malam
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Tanggal</th>
                  <th className="pb-3 font-medium">Petugas (Blok)</th>
                  <th className="pb-3 font-medium">Jam Check-in</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Keterangan</th>
                  <th className="pb-3 font-medium">Dicatat Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => {
                  const u = getUser(item.user_id);
                  const recorder = getUser(item.recorded_by);
                  const badge = attendanceBadgeMap[item.status];
                  return (
                    <tr key={item.id} className="hover:bg-muted/50">
                      <td className="py-3 font-medium whitespace-nowrap">{formatDate(item.patrol_date)}</td>
                      <td className="py-3">
                        <span className="font-semibold">{u?.full_name || item.user_id}</span>
                        <span className="text-xs text-muted-foreground ml-1.5">
                          ({getHouseBlock(u?.house_id)})
                        </span>
                      </td>
                      <td className="py-3 font-mono text-xs">{item.check_in_time || "-"}</td>
                      <td className="py-3">
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", badge.className)}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 text-muted-foreground max-w-xs">{item.notes}</td>
                      <td className="py-3 text-xs text-muted-foreground">{recorder?.full_name || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
