"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { QrCode, ScanLine, Calendar, Printer, CheckCircle, Clock, Lock, X, FileText, Users, Pencil, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DocumentHeader } from "@/components/brand-logo";
import { useAuth } from "@/contexts/auth-context";
import { mockJimpitanSessions, mockUsers, mockJimpitanLogs, mockHouses, mockPatrolSchedules } from "@/lib/mock-data";
import { checkPatrolScanAccess } from "@/lib/patrol-access";
import { type JimpitanSession, type House, type PatrolSchedule, type JimpitanLog, type User, type PatrolAttendance } from "@/lib/types";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";

type AttendanceWithUser = PatrolAttendance & { user?: User };

export default function JimpitanRekapPage() {
  const { user, hasPermission } = useAuth();
  const canVerify = hasPermission("jimpitan", "verify");
  const canGenerateQR = hasPermission("jimpitan", "generate_qr");
  const isBendahara = user?.role === "bendahara";

  const [sessions, setSessions] = useState<JimpitanSession[]>(mockJimpitanSessions);
  const [logsList, setLogsList] = useState<JimpitanLog[]>(mockJimpitanLogs);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);
  const [schedulesList, setSchedulesList] = useState<PatrolSchedule[]>(mockPatrolSchedules);
  const [attendancesList, setAttendancesList] = useState<AttendanceWithUser[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("js-1");
  const [detailSessionId, setDetailSessionId] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [editSession, setEditSession] = useState<JimpitanSession | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");
  const [editNotes, setEditNotes] = useState<string>("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    fetch("/api/jimpitan")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.sessions)) {
          setSessions(data.sessions);
          if (data.sessions[0]?.id) setSelectedSessionId(data.sessions[0].id);
        }
        if (Array.isArray(data?.logs)) setLogsList(data.logs);
        if (Array.isArray(data?.users)) setUsersList(data.users);
        if (Array.isArray(data?.houses)) setHousesList(data.houses);
        if (Array.isArray(data?.attendances)) setAttendancesList(data.attendances);
      })
      .catch(() => {});
    fetch("/api/jimpitan/jadwal")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.schedules)) setSchedulesList(data.schedules);
      })
      .catch(() => {});
    return () => clearInterval(timer);
  }, []);

  const scanAccess = now
    ? checkPatrolScanAccess(user, now, { houses: housesList, schedules: schedulesList })
    : null;

  const getUserName = (uid: string | null) => {
    if (!uid) return "-";
    return usersList.find((u) => u.id === uid)?.full_name || uid;
  };

  const handleVerifyHandover = async (sessionId: string) => {
    try {
      const res = await fetch("/api/jimpitan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          setSessions((prev) => prev.map((s) => (s.id === sessionId ? data.session : s)));
          return;
        }
      }
    } catch {}

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              status: "verified",
              verified_by: user?.id || "usr-5",
              verified_at: new Date().toISOString(),
            }
          : s
      )
    );
  };

  const openEditSessionModal = (session: JimpitanSession) => {
    setEditSession(session);
    setEditAmount(String(session.total_amount));
    setEditNotes("");
    setEditError(null);
  };

  const handleSaveEditAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSession || isSavingEdit) return;
    setEditError(null);
    const cleanDigits = editAmount.replace(/\D/g, "");
    const parsed = cleanDigits === "" ? NaN : parseInt(cleanDigits, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setEditError("Masukkan nominal uang fisik yang valid (angka bulat >= 0).");
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch("/api/jimpitan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_amount",
          session_id: editSession.id,
          total_amount: parsed,
          notes: editNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui nominal jimpitan.");
        return;
      }
      if (data.session) {
        setSessions((prev) => prev.map((s) => (s.id === editSession.id ? data.session : s)));
      }
      setActionMsg(
        `Nominal setoran ${formatDate(editSession.patrol_date)} diperbarui menjadi ${formatCurrency(parsed)}${
          editSession.status === "verified" ? " (Buku Kas Umum ikut tersinkron)" : ""
        }.`
      );
      setEditSession(null);
    } catch {
      setEditError("Tidak dapat terhubung ke server.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const totalVerified = sessions
    .filter((s) => s.status === "verified")
    .reduce((sum, s) => sum + s.total_amount, 0);

  const waitingCount = sessions.filter((s) => s.status === "waiting_handover").length;

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) || null;
  const selectedLogs = logsList.filter((log) => log.session_id === selectedSessionId);

  const detailSession = detailSessionId ? sessions.find((s) => s.id === detailSessionId) || null : null;
  const detailLogs = detailSession ? logsList.filter((log) => log.session_id === detailSession.id) : [];
  const detailFilledLogs = detailLogs.filter((log) => !log.is_empty);
  const detailEmptyLogs = detailLogs.filter((log) => log.is_empty);
  const detailAttendances = detailSession
    ? attendancesList.filter((att) => att.patrol_date === detailSession.patrol_date)
    : [];

  const getLogHouse = (log: JimpitanLog) => {
    return log.house || housesList.find((h) => h.id === log.house_id);
  };

  const formatScanTime = (iso?: string) => {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Jimpitan Ronda</h1>
          <p className="text-sm text-muted-foreground">Rekap sesi jimpitan, verifikasi setoran, dan akses scan QR</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {scanAccess?.allowed ? (
            <Link href="/jimpitan/scan">
              <Button size="sm">
                <ScanLine className="w-4 h-4" />
                Buka Scanner QR
              </Button>
            </Link>
          ) : (
            <Link href="/jimpitan/scan">
              <Button size="sm" variant="outline" title="Hanya terbuka untuk anggota ronda malam ini (19:00 - 05:00)">
                <Lock className="w-4 h-4" />
                Scanner Terkunci
              </Button>
            </Link>
          )}
          <Link href="/jimpitan/jadwal">
            <Button variant="outline" size="sm">
              <Calendar className="w-4 h-4" />
              Jadwal Ronda
            </Button>
          </Link>
          <Link href="/jimpitan/absensi">
            <Button variant="outline" size="sm">
              <CheckCircle className="w-4 h-4" />
              Absensi Ronda
            </Button>
          </Link>
          {canGenerateQR && (
            <Link href="/jimpitan/qr-generator">
              <Button variant="outline" size="sm">
                <Printer className="w-4 h-4" />
                Cetak Stiker QR
              </Button>
            </Link>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl p-3.5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 text-sm flex items-center justify-between gap-2 print:hidden">
          <span className="font-medium">{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Total Terverifikasi</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totalVerified)}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Menunggu Setoran</p>
              <p className="text-2xl font-bold text-yellow-600 mt-1">{waitingCount} Sesi</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Total Sesi Tercatat</p>
              <p className="text-2xl font-bold mt-1">{sessions.length} Malam</p>
            </div>
            <QrCode className="w-8 h-8 text-primary" />
          </CardContent>
        </Card>
      </div>

      {/* Sessions Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Sesi Jimpitan Harian</CardTitle>
          <CardDescription>Bendahara mencocokkan uang fisik lalu klik Verifikasi Terima</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {sessions.map((s) => (
              <div key={s.id} className="rounded-xl border border-border p-3.5 space-y-2.5 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{formatDate(s.patrol_date)}</p>
                    <p className="text-xs text-muted-foreground">Penutup: {getUserName(s.closed_by)}</p>
                  </div>
                  <span className={cn("text-[11px] px-2.5 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(s.status))}>
                    {getStatusLabel(s.status)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-border/60">
                  <div>
                    <span className="text-muted-foreground">Total: </span>
                    <span className="font-bold text-green-600 text-sm">{formatCurrency(s.total_amount)}</span>
                  </div>
                  <span className="text-muted-foreground truncate max-w-[150px]">
                    Verif: {getUserName(s.verified_by)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {s.status === "waiting_handover" && canVerify && (
                    <Button size="sm" variant="success" className="flex-1" onClick={() => handleVerifyHandover(s.id)}>
                      Verifikasi Terima
                    </Button>
                  )}
                  {isBendahara && (
                    <Button size="sm" variant="outline" onClick={() => openEditSessionModal(s)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={selectedSessionId === s.id ? "secondary" : "outline"}
                    className="flex-1"
                    onClick={() => {
                      setSelectedSessionId(s.id);
                      setDetailSessionId(s.id);
                    }}
                  >
                    Detail Laporan
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Tablet & Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Tanggal Ronda</th>
                  <th className="pb-3 font-medium">Petugas Penutup</th>
                  <th className="pb-3 font-medium">Total Uang</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Verifikator</th>
                  <th className="pb-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/50">
                    <td className="py-3 font-medium">{formatDate(s.patrol_date)}</td>
                    <td className="py-3">{getUserName(s.closed_by)}</td>
                    <td className="py-3 font-semibold text-green-600">{formatCurrency(s.total_amount)}</td>
                    <td className="py-3">
                      <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(s.status))}>
                        {getStatusLabel(s.status)}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground">{getUserName(s.verified_by)}</td>
                    <td className="py-3 text-right space-x-2">
                      {s.status === "waiting_handover" && canVerify && (
                        <Button size="sm" variant="success" onClick={() => handleVerifyHandover(s.id)}>
                          Verifikasi Terima
                        </Button>
                      )}
                      {isBendahara && (
                        <Button size="sm" variant="outline" onClick={() => openEditSessionModal(s)}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={selectedSessionId === s.id ? "secondary" : "ghost"}
                        onClick={() => {
                          setSelectedSessionId(s.id);
                          setDetailSessionId(s.id);
                        }}
                      >
                        Detail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Detail Logs for Selected Session */}
      <Card className="print:hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              Log Scan Rumah — {selectedSession ? formatDate(selectedSession.patrol_date) : selectedSessionId}
            </CardTitle>
            <CardDescription>Detail nominal per rumah yang dipindai petugas ronda</CardDescription>
          </div>
          {selectedSession && (
            <Button size="sm" variant="outline" onClick={() => setDetailSessionId(selectedSession.id)}>
              <FileText className="w-4 h-4" />
              Buka Laporan Lengkap
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {selectedLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Belum ada laporan scan rumah yang masuk pada sesi ini.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {selectedLogs.map((log) => {
                const house = getLogHouse(log);
                return (
                  <div key={log.id} className="border border-border rounded-lg p-3 text-center">
                    <p className="text-sm font-bold">{house?.block_number || "-"}</p>
                    <p className="text-xs text-muted-foreground truncate">{house?.head_of_family || "-"}</p>
                    <p className={cn("text-sm font-semibold mt-1", log.is_empty ? "text-muted-foreground" : "text-green-600")}>
                      {log.is_empty ? "Kosong" : formatCurrency(log.amount)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Detail Laporan Sesi Jimpitan */}
      {detailSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:static print:bg-transparent print:p-0"
          onClick={() => setDetailSessionId(null)}
        >
          <Card
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40 print:max-h-none print:shadow-none print:border-0"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border pb-4 print:hidden">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <CardTitle className="text-lg">
                    Laporan Sesi Jimpitan — {formatDate(detailSession.patrol_date)}
                  </CardTitle>
                  <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(detailSession.status))}>
                    {getStatusLabel(detailSession.status)}
                  </span>
                </div>
                <CardDescription className="mt-1">
                  Ringkasan setoran jimpitan, log scan rumah yang masuk, dan absensi petugas ronda
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDetailSessionId(null)}
                aria-label="Tutup modal detail"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-5 pt-5">
              {/* Kop Resmi saat Dicetak */}
              <div className="hidden print:block">
                <DocumentHeader
                  documentTitle="Laporan Sesi Jimpitan Ronda"
                  documentSubtitle={formatDate(detailSession.patrol_date)}
                />
              </div>

              {/* Ringkasan Sesi */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Total Uang Masuk</p>
                  <p className="text-lg font-bold text-green-600 mt-0.5">{formatCurrency(detailSession.total_amount)}</p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Rumah Ter-scan</p>
                  <p className="text-lg font-bold mt-0.5">{detailLogs.length} Rumah</p>
                  <p className="text-[11px] text-muted-foreground">
                    {detailFilledLogs.length} terisi • {detailEmptyLogs.length} kosong
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Petugas Penutup</p>
                  <p className="text-sm font-semibold mt-1 truncate">{getUserName(detailSession.closed_by)}</p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Verifikator</p>
                  <p className="text-sm font-semibold mt-1 truncate">{getUserName(detailSession.verified_by)}</p>
                  {detailSession.verified_at && (
                    <p className="text-[10px] text-muted-foreground">{formatDate(detailSession.verified_at)}</p>
                  )}
                </div>
              </div>

              {/* Daftar Laporan Scan Rumah */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-primary" />
                  Laporan Scan Rumah yang Masuk ({detailLogs.length})
                </h3>
                {detailLogs.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                    Belum ada laporan scan rumah yang masuk untuk tanggal {formatDate(detailSession.patrol_date)}.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                          <th className="py-2.5 px-3 font-medium">Blok</th>
                          <th className="py-2.5 px-3 font-medium">Kepala Keluarga</th>
                          <th className="py-2.5 px-3 font-medium">Petugas Scan</th>
                          <th className="py-2.5 px-3 font-medium">Waktu</th>
                          <th className="py-2.5 px-3 font-medium text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detailLogs.map((log) => {
                          const house = getLogHouse(log);
                          return (
                            <tr key={log.id} className="hover:bg-muted/30">
                              <td className="py-2 px-3 font-bold">{house?.block_number || "-"}</td>
                              <td className="py-2 px-3">{house?.head_of_family || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{getUserName(log.scanned_by)}</td>
                              <td className="py-2 px-3 text-muted-foreground">{formatScanTime(log.scanned_at)}</td>
                              <td className={cn("py-2 px-3 text-right font-semibold", log.is_empty ? "text-muted-foreground" : "text-green-600")}>
                                {log.is_empty ? "Kosong" : formatCurrency(log.amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Laporan Absensi Ronda */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  Laporan Absensi Petugas Ronda ({detailAttendances.length})
                </h3>
                {detailAttendances.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    Belum ada catatan absensi ronda untuk tanggal {formatDate(detailSession.patrol_date)}.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                          <th className="py-2 px-3 font-medium">Nama / Blok</th>
                          <th className="py-2 px-3 font-medium">Status</th>
                          <th className="py-2 px-3 font-medium">Jam Masuk</th>
                          <th className="py-2 px-3 font-medium">Catatan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detailAttendances.map((att) => {
                          const attUser = att.user || usersList.find((u) => u.id === att.user_id);
                          const attHouse = attUser?.house || housesList.find((h) => h.id === attUser?.house_id);
                          return (
                            <tr key={att.id}>
                              <td className="py-2 px-3 font-medium">
                                {attUser?.full_name || att.user_id}
                                {attHouse?.block_number ? ` (${attHouse.block_number})` : ""}
                              </td>
                              <td className="py-2 px-3">
                                <span className={cn("text-[11px] px-2 py-0.5 rounded-full font-medium capitalize", getStatusBadgeColor(att.status))}>
                                  {getStatusLabel(att.status)}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-muted-foreground">{att.check_in_time || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{att.notes || "-"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-border print:hidden">
                {detailSession.status === "waiting_handover" && canVerify && (
                  <Button
                    type="button"
                    variant="success"
                    onClick={() => handleVerifyHandover(detailSession.id)}
                  >
                    <CheckCircle className="w-4 h-4" />
                    Verifikasi Terima
                  </Button>
                )}
                {isBendahara && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const target = detailSession;
                      setDetailSessionId(null);
                      openEditSessionModal(target);
                    }}
                  >
                    <Pencil className="w-4 h-4" />
                    Edit Nominal Fisik
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" />
                  Cetak Laporan
                </Button>
                <Button type="button" variant="secondary" onClick={() => setDetailSessionId(null)}>
                  Tutup
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      {/* Popup Edit Nominal Fisik Jimpitan (Khusus Bendahara) */}
      {editSession && isBendahara && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-jimpitan-title"
        >
          <Card className="w-full max-w-md shadow-2xl border-primary/40">
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle id="edit-jimpitan-title" className="text-lg">
                  Edit Nominal Uang Fisik Jimpitan
                </CardTitle>
                <CardDescription>
                  Sesuaikan nominal laporan agar sinkron dengan uang fisik yang diterima Bendahara
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setEditSession(null)}
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveEditAmount} className="space-y-4">
                <div className="rounded-xl bg-muted/50 border border-border p-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tanggal Ronda</span>
                    <span className="font-semibold text-foreground">{formatDate(editSession.patrol_date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Petugas Penutup</span>
                    <span className="font-medium text-foreground">{getUserName(editSession.closed_by)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Nominal Dilaporkan</span>
                    <span className="font-bold text-green-600">{formatCurrency(editSession.total_amount)}</span>
                  </div>
                </div>

                {editSession.status === "verified" && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Sesi ini sudah terverifikasi. Mengubah nominal akan otomatis menyinkronkan jumlah pemasukan di Buku Kas Umum.
                    </span>
                  </div>
                )}

                {editError && (
                  <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-2.5 text-xs text-red-600 dark:text-red-400">
                    {editError}
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Nominal Uang Fisik Sebenarnya (Rp)
                  </label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    required
                    className="mt-1 font-mono text-base"
                    placeholder="Contoh: 7500"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value.replace(/\D/g, ""))}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Catatan Penyesuaian (Opsional)
                  </label>
                  <Input
                    type="text"
                    className="mt-1"
                    placeholder="Contoh: Uang fisik diterima Rp 7.000 (selisih Rp 500)"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setEditSession(null)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={isSavingEdit}>
                    {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
