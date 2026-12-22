"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2, Clock, XCircle, Plus, Search, Users, CalendarDays, List, LayoutGrid, BarChart3, Printer, AlertCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DocumentHeader } from "@/components/brand-logo";
import { useAuth } from "@/contexts/auth-context";
import { PATROL_DAYS } from "@/lib/constants";
import { getPatrolDayFromDateStr } from "@/lib/patrol-access";
import { type PatrolAttendance, type PatrolAttendanceStatus, type PatrolDay, type User, type House } from "@/lib/types";
import { formatDate, formatPeriodMonth, cn, getRoleName } from "@/lib/utils";

interface MemberMonthlyRecap {
  user_id: string;
  full_name: string;
  block_number: string;
  patrol_group: PatrolDay | null;
  hadir: number;
  izin: number;
  alfa: number;
  total: number;
  attendance_rate: number;
}

const attendanceBadgeMap: Record<PatrolAttendanceStatus, { label: string; className: string }> = {
  hadir: { label: "Datang", className: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200" },
  izin: { label: "Izin", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200" },
  alfa: { label: "Tanpa Keterangan", className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200" },
};

export default function AbsensiRondaPage() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("jimpitan", "manage_schedule");
  const isLeadershipRecapRole = Boolean(
    user && ["ketua", "wakil", "sekretaris"].includes(user.role)
  );

  const [attendances, setAttendances] = useState<PatrolAttendance[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [housesList, setHousesList] = useState<House[]>([]);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [canViewMonthlyRecap, setCanViewMonthlyRecap] = useState(false);
  const [monthlyRecap, setMonthlyRecap] = useState<MemberMonthlyRecap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PatrolAttendanceStatus>("all");
  const [dayFilter, setDayFilter] = useState<"all" | PatrolDay>("all");
  const [recapGroupFilter, setRecapGroupFilter] = useState<"all" | PatrolDay>("all");
  const [viewMode, setViewMode] = useState<"daily" | "table" | "recap">("daily");
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formDate, setFormDate] = useState("");
  const [formUserId, setFormUserId] = useState("");
  const [formStatus, setFormStatus] = useState<PatrolAttendanceStatus>("hadir");
  const [formNotes, setFormNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadAttendanceData = useCallback(async (month: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/jimpitan/absensi?month=${encodeURIComponent(month)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.attendances)) setAttendances(data.attendances);
      if (Array.isArray(data?.users)) {
        setUsersList(data.users);
        if (data.users.length > 0) {
          setFormUserId((prev) =>
            data.users.some((u: User) => u.id === prev) ? prev : data.users[0].id
          );
        }
      }
      if (Array.isArray(data?.houses)) setHousesList(data.houses);
      if (Array.isArray(data?.availableMonths)) setAvailableMonths(data.availableMonths);
      setCanViewMonthlyRecap(Boolean(data?.canViewMonthlyRecap));
      if (Array.isArray(data?.monthlyMemberRecap)) {
        setMonthlyRecap(data.monthlyMemberRecap);
      } else {
        setMonthlyRecap([]);
      }
    } catch {
      // handled gracefully via empty state
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA");
    setFormDate((prev) => prev || today);
  }, []);

  useEffect(() => {
    loadAttendanceData(selectedMonth);
  }, [selectedMonth, user?.id, loadAttendanceData]);

  useEffect(() => {
    if (!isLeadershipRecapRole && viewMode === "recap") {
      setViewMode("daily");
    }
  }, [isLeadershipRecapRole, viewMode]);

  const getUser = (uid: string) => usersList.find((u) => u.id === uid);
  const getHouseBlock = (houseId?: string) => {
    if (!houseId) return "-";
    return housesList.find((h) => h.id === houseId)?.block_number || "-";
  };

  const byDay = attendances.filter((a) => {
    if (dayFilter === "all") return true;
    return getPatrolDayFromDateStr(a.patrol_date) === dayFilter;
  });

  const filtered = byDay.filter((a) => {
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (searchQuery) {
      const u = getUser(a.user_id);
      const block = getHouseBlock(u?.house_id);
      const q = searchQuery.toLowerCase();
      return (
        u?.full_name.toLowerCase().includes(q) ||
        block.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q) ||
        a.patrol_date.includes(q)
      );
    }
    return true;
  });

  // Kelompokkan per tanggal ronda (untuk tampilan per hari / setiap tanggal)
  const groupedByDate = React.useMemo(() => {
    const map = new Map<string, PatrolAttendance[]>();
    for (const item of filtered) {
      const existing = map.get(item.patrol_date);
      if (existing) existing.push(item);
      else map.set(item.patrol_date, [item]);
    }
    return Array.from(map.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([patrolDate, items]) => {
        const patrolDay = getPatrolDayFromDateStr(patrolDate);
        const dayInfo = PATROL_DAYS.find((d) => d.value === patrolDay);
        const [y, m, d] = patrolDate.split("-").map(Number);
        const weekdayLabel = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString("id-ID", {
          weekday: "long",
        });
        return {
          patrolDate,
          patrolDay,
          dayLabel: dayInfo?.shortLabel || weekdayLabel,
          groupLabel: dayInfo?.label || weekdayLabel,
          weekdayLabel,
          items,
          hadirItems: items.filter((i) => i.status === "hadir"),
          izinItems: items.filter((i) => i.status === "izin"),
          alfaItems: items.filter((i) => i.status === "alfa"),
        };
      });
  }, [filtered]);

  const totalHadir = byDay.filter((a) => a.status === "hadir").length;
  const totalIzin = byDay.filter((a) => a.status === "izin").length;
  const totalAlfa = byDay.filter((a) => a.status === "alfa").length;
  const attendanceRate = byDay.length > 0 ? Math.round((totalHadir / byDay.length) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setActionMsg(null);
    setIsSubmitting(true);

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
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(data?.error || "Gagal menyimpan presensi ronda ke database.");
        return;
      }

      setShowForm(false);
      setFormNotes("");
      setActionMsg(`Presensi ronda tanggal ${formatDate(formDate)} berhasil disimpan ke database.`);
      await loadAttendanceData(selectedMonth);
    } catch {
      setFormError("Tidak dapat terhubung ke server untuk menyimpan presensi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredMonthlyRecap = monthlyRecap.filter((row) => {
    if (recapGroupFilter !== "all" && row.patrol_group !== recapGroupFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        row.full_name.toLowerCase().includes(q) ||
        row.block_number.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Hasil Presensi Ronda</h1>
          <p className="text-sm text-muted-foreground">
            Tersimpan di database — seluruh warga dapat melihat riwayat ronda bulan lalu &amp; kini ({user ? getRoleName(user.role) : ""})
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

      {actionMsg && (
        <div className="rounded-xl p-3.5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 text-sm flex items-center justify-between gap-2 print:hidden">
          <span className="font-medium">{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg(null)} className="text-xs opacity-70 hover:opacity-100">
            Tutup
          </button>
        </div>
      )}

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
            {formError && (
              <div className="mb-3 rounded-lg bg-red-500/10 border border-red-500/25 p-2.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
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
                  {usersList.map((u) => (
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
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Menyimpan..." : "Simpan Presensi"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter Bulan & Hari Ronda */}
      <Card className="print:hidden">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-border/60">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider shrink-0">
                Periode Bulan:
              </label>
              <select
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium min-w-[200px]"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Filter Periode Bulan Ronda"
              >
                <option value="all">Semua Bulan</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatPeriodMonth(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "daily" ? "default" : "outline"}
                onClick={() => setViewMode("daily")}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Per Hari
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "table" ? "default" : "outline"}
                onClick={() => setViewMode("table")}
              >
                <List className="w-3.5 h-3.5" /> Tabel Lengkap
              </Button>
              {(canViewMonthlyRecap || isLeadershipRecapRole) && (
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "recap" ? "default" : "outline"}
                  onClick={() => setViewMode("recap")}
                >
                  <BarChart3 className="w-3.5 h-3.5" /> Rekap Bulanan Anggota
                </Button>
              )}
            </div>
          </div>

          {viewMode !== "recap" && (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <CalendarDays className="w-4 h-4 text-primary" />
                Pilih Hari Ronda
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={dayFilter === "all" ? "default" : "outline"}
                  onClick={() => setDayFilter("all")}
                >
                  Semua Hari
                </Button>
                {PATROL_DAYS.map((d) => {
                  const countForDay = attendances.filter(
                    (a) => getPatrolDayFromDateStr(a.patrol_date) === d.value && a.status === "hadir"
                  ).length;
                  return (
                    <Button
                      key={d.value}
                      type="button"
                      size="sm"
                      variant={dayFilter === d.value ? "default" : "outline"}
                      onClick={() => setDayFilter(d.value)}
                    >
                      {d.shortLabel}
                      {countForDay > 0 && (
                        <span className="ml-1 text-[10px] opacity-80">({countForDay})</span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Filter Status & Pencarian */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between print:hidden">
        {viewMode === "recap" ? (
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant={recapGroupFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setRecapGroupFilter("all")}
            >
              Semua Grup Ronda
            </Button>
            {PATROL_DAYS.map((d) => (
              <Button
                key={d.value}
                variant={recapGroupFilter === d.value ? "default" : "outline"}
                size="sm"
                onClick={() => setRecapGroupFilter(d.value)}
              >
                {d.shortLabel}
              </Button>
            ))}
          </div>
        ) : (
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
        )}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder={viewMode === "recap" ? "Cari nama atau blok anggota..." : "Cari nama, blok, catatan..."}
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Attendance View: Rekap Bulanan Anggota (Khusus Ketua, Wakil, Sekretaris) / Per Hari / Tabel Lengkap */}
      {isLoading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Memuat data presensi ronda dari database...
          </CardContent>
        </Card>
      ) : viewMode === "recap" && (canViewMonthlyRecap || isLeadershipRecapRole) ? (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <DocumentHeader
                className="hidden print:flex mb-3"
                documentTitle="Rekap Tingkat Kehadiran Anggota Ronda"
                documentSubtitle={
                  selectedMonth === "all" ? "Seluruh Periode" : formatPeriodMonth(selectedMonth)
                }
              />
              <CardTitle className="text-base">
                Rekap Tingkat Kehadiran Anggota Ronda —{" "}
                {selectedMonth === "all" ? "Seluruh Bulan" : formatPeriodMonth(selectedMonth)}
              </CardTitle>
              <CardDescription>
                Khusus Ketua, Wakil Ketua &amp; Sekretaris • Persentase kehadiran tiap anggota ronda ({filteredMonthlyRecap.length} anggota)
              </CardDescription>
            </div>
            <Button type="button" size="sm" variant="outline" className="print:hidden" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Cetak Rekap
            </Button>
          </CardHeader>
          <CardContent>
            {filteredMonthlyRecap.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Belum ada data anggota ronda untuk filter yang dipilih.
              </p>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="space-y-3 md:hidden print:hidden">
                  {filteredMonthlyRecap.map((row) => {
                    const groupLabel = row.patrol_group
                      ? PATROL_DAYS.find((d) => d.value === row.patrol_group)?.label || row.patrol_group
                      : "Belum Ditentukan";
                    const rateColor =
                      row.total === 0
                        ? "bg-muted text-muted-foreground"
                        : row.attendance_rate >= 80
                        ? "bg-emerald-500"
                        : row.attendance_rate >= 50
                        ? "bg-amber-500"
                        : "bg-red-500";
                    const rateTextColor =
                      row.total === 0
                        ? "text-muted-foreground"
                        : row.attendance_rate >= 80
                        ? "text-emerald-600 dark:text-emerald-400"
                        : row.attendance_rate >= 50
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-red-600 dark:text-red-400";
                    return (
                      <div key={row.user_id} className="rounded-xl border border-border p-3.5 space-y-2.5 bg-background">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-sm">
                              {row.block_number} — {row.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground">Grup {groupLabel}</p>
                          </div>
                          <span className={cn("text-xs font-bold tabular-nums", rateTextColor)}>
                            {row.total === 0 ? "Belum tercatat" : `${row.attendance_rate}%`}
                          </span>
                        </div>
                        {row.total > 0 && (
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className={cn("h-full rounded-full", rateColor)}
                              style={{ width: `${row.attendance_rate}%` }}
                            />
                          </div>
                        )}
                        <div className="grid grid-cols-4 gap-1.5 text-center text-[11px] pt-1">
                          <div className="rounded bg-green-500/10 py-1 text-green-700 dark:text-green-300 font-semibold tabular-nums">
                            Hadir: {row.hadir}
                          </div>
                          <div className="rounded bg-yellow-500/10 py-1 text-yellow-700 dark:text-yellow-300 font-semibold tabular-nums">
                            Izin: {row.izin}
                          </div>
                          <div className="rounded bg-red-500/10 py-1 text-red-700 dark:text-red-300 font-semibold tabular-nums">
                            Alfa: {row.alfa}
                          </div>
                          <div className="rounded bg-muted py-1 text-foreground font-semibold tabular-nums">
                            Total: {row.total}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="pb-3 px-2 font-medium whitespace-nowrap">Blok</th>
                        <th className="pb-3 px-2 font-medium">Nama Anggota</th>
                        <th className="pb-3 px-2 font-medium whitespace-nowrap">Grup Ronda</th>
                        <th className="pb-3 px-2 font-medium text-center whitespace-nowrap">Hadir</th>
                        <th className="pb-3 px-2 font-medium text-center whitespace-nowrap">Izin</th>
                        <th className="pb-3 px-2 font-medium text-center whitespace-nowrap">Tanpa Ket</th>
                        <th className="pb-3 px-2 font-medium text-center whitespace-nowrap">Total Sesi</th>
                        <th className="pb-3 px-2 font-medium whitespace-nowrap">Tingkat Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredMonthlyRecap.map((row) => {
                        const groupLabel = row.patrol_group
                          ? PATROL_DAYS.find((d) => d.value === row.patrol_group)?.label || row.patrol_group
                          : "Belum Ditentukan";
                        const rateColor =
                          row.total === 0
                            ? "bg-muted text-muted-foreground"
                            : row.attendance_rate >= 80
                            ? "bg-emerald-500"
                            : row.attendance_rate >= 50
                            ? "bg-amber-500"
                            : "bg-red-500";
                        const rateTextColor =
                          row.total === 0
                            ? "text-muted-foreground"
                            : row.attendance_rate >= 80
                            ? "text-emerald-600 dark:text-emerald-400"
                            : row.attendance_rate >= 50
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-red-600 dark:text-red-400";
                        return (
                          <tr key={row.user_id} className="hover:bg-muted/40">
                            <td className="py-3 px-2 font-bold whitespace-nowrap">{row.block_number}</td>
                            <td className="py-3 px-2 font-medium">{row.full_name}</td>
                            <td className="py-3 px-2 text-xs text-muted-foreground whitespace-nowrap">{groupLabel}</td>
                            <td className="py-3 px-2 text-center font-semibold text-green-600 tabular-nums">{row.hadir}</td>
                            <td className="py-3 px-2 text-center font-semibold text-yellow-600 tabular-nums">{row.izin}</td>
                            <td className="py-3 px-2 text-center font-semibold text-red-600 tabular-nums">{row.alfa}</td>
                            <td className="py-3 px-2 text-center font-medium tabular-nums">{row.total}</td>
                            <td className="py-3 px-2 min-w-[160px]">
                              {row.total === 0 ? (
                                <span className="text-xs text-muted-foreground">Belum tercatat</span>
                              ) : (
                                <div className="flex items-center gap-2.5">
                                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className={cn("h-full rounded-full transition-all", rateColor)}
                                      style={{ width: `${row.attendance_rate}%` }}
                                    />
                                  </div>
                                  <span className={cn("text-xs font-bold w-10 text-right tabular-nums", rateTextColor)}>
                                    {row.attendance_rate}%
                                  </span>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "daily" ? (
        <div className="space-y-4">
          {groupedByDate.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Belum ada catatan presensi ronda untuk filter hari/status yang dipilih.
              </CardContent>
            </Card>
          ) : (
            groupedByDate.map((group) => (
              <Card key={group.patrolDate}>
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base flex flex-wrap items-center gap-2">
                        <span>{group.weekdayLabel}, {formatDate(group.patrolDate)}</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                          Grup {group.groupLabel}
                        </span>
                      </CardTitle>
                      <CardDescription>
                        Rekap kehadiran petugas ronda pada hari {group.dayLabel}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="px-2.5 py-1 rounded-lg bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200">
                        Hadir: {group.hadirItems.length}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200">
                        Izin: {group.izinItems.length}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200">
                        Tanpa Ket: {group.alfaItems.length}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Daftar Warga yang Hadir */}
                  <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-green-50/40 dark:bg-green-950/20 p-3.5">
                    <p className="text-xs font-semibold text-green-800 dark:text-green-300 uppercase tracking-wider mb-2">
                      Petugas yang Hadir ({group.hadirItems.length})
                    </p>
                    {group.hadirItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Tidak ada petugas berstatus hadir pada hari ini.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {group.hadirItems.map((item) => {
                          const u = getUser(item.user_id);
                          const block = getHouseBlock(u?.house_id);
                          return (
                            <div
                              key={item.id}
                              className="inline-flex items-center gap-2 rounded-lg border border-green-200 dark:border-green-800 bg-background px-3 py-1.5 text-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
                              <span className="font-semibold text-foreground">{u?.full_name || item.user_id}</span>
                              <span className="text-muted-foreground">({block})</span>
                              {item.check_in_time && (
                                <span className="font-mono text-[11px] text-green-700 dark:text-green-300">
                                  • {item.check_in_time}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Daftar Izin / Tanpa Keterangan jika ada */}
                  {(group.izinItems.length > 0 || group.alfaItems.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {group.izinItems.map((item) => {
                        const u = getUser(item.user_id);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded-lg border border-border px-3 py-2 bg-muted/30"
                          >
                            <div>
                              <span className="font-semibold">{u?.full_name || item.user_id}</span>{" "}
                              <span className="text-muted-foreground">({getHouseBlock(u?.house_id)})</span>
                              {item.notes && <p className="text-[11px] text-muted-foreground">{item.notes}</p>}
                            </div>
                            <span className={cn("px-2 py-0.5 rounded-full font-medium shrink-0", attendanceBadgeMap.izin.className)}>
                              Izin
                            </span>
                          </div>
                        );
                      })}
                      {group.alfaItems.map((item) => {
                        const u = getUser(item.user_id);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded-lg border border-border px-3 py-2 bg-muted/30"
                          >
                            <div>
                              <span className="font-semibold">{u?.full_name || item.user_id}</span>{" "}
                              <span className="text-muted-foreground">({getHouseBlock(u?.house_id)})</span>
                              {item.notes && <p className="text-[11px] text-muted-foreground">{item.notes}</p>}
                            </div>
                            <span className={cn("px-2 py-0.5 rounded-full font-medium shrink-0", attendanceBadgeMap.alfa.className)}>
                              Tanpa Keterangan
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Hasil Presensi Ronda ({filtered.length} Catatan)</CardTitle>
            <CardDescription>
              Semua pengurus dan warga dapat memantau rekap kehadiran ronda malam
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Mobile Card View */}
            <div className="space-y-3 md:hidden">
              {filtered.map((item) => {
                const u = getUser(item.user_id);
                const recorder = getUser(item.recorded_by);
                const badge = attendanceBadgeMap[item.status];
                const dayShort = PATROL_DAYS.find((d) => d.value === getPatrolDayFromDateStr(item.patrol_date))?.shortLabel;
                return (
                  <div key={item.id} className="rounded-xl border border-border p-3.5 space-y-2 bg-background">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">
                          {u?.full_name || item.user_id} ({getHouseBlock(u?.house_id)})
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {dayShort ? `${dayShort}, ` : ""}{formatDate(item.patrol_date)}
                          {item.check_in_time ? ` • ${item.check_in_time}` : ""}
                        </p>
                      </div>
                      <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0", badge.className)}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.notes} • Dicatat: {recorder?.full_name || "-"}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-3 px-2 font-medium whitespace-nowrap">Hari / Tanggal</th>
                    <th className="pb-3 px-2 font-medium">Petugas (Blok)</th>
                    <th className="pb-3 px-2 font-medium whitespace-nowrap">Jam Check-in</th>
                    <th className="pb-3 px-2 font-medium whitespace-nowrap">Status</th>
                    <th className="pb-3 px-2 font-medium">Keterangan</th>
                    <th className="pb-3 px-2 font-medium whitespace-nowrap">Dicatat Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((item) => {
                    const u = getUser(item.user_id);
                    const recorder = getUser(item.recorded_by);
                    const badge = attendanceBadgeMap[item.status];
                    const dayShort = PATROL_DAYS.find((d) => d.value === getPatrolDayFromDateStr(item.patrol_date))?.shortLabel;
                    return (
                      <tr key={item.id} className="hover:bg-muted/50">
                        <td className="py-3 px-2 font-medium whitespace-nowrap">
                          {dayShort ? `${dayShort}, ` : ""}{formatDate(item.patrol_date)}
                        </td>
                        <td className="py-3 px-2">
                          <span className="font-semibold">{u?.full_name || item.user_id}</span>
                          <span className="text-xs text-muted-foreground ml-1.5">
                            ({getHouseBlock(u?.house_id)})
                          </span>
                        </td>
                        <td className="py-3 px-2 font-mono text-xs whitespace-nowrap">{item.check_in_time || "-"}</td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", badge.className)}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground max-w-xs">{item.notes}</td>
                        <td className="py-3 px-2 text-xs text-muted-foreground whitespace-nowrap">{recorder?.full_name || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
