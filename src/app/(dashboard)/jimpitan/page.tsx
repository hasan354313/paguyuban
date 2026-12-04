"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { QrCode, ScanLine, Calendar, Printer, CheckCircle, Clock, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockJimpitanSessions, mockUsers, mockJimpitanLogs, mockHouses, mockPatrolSchedules } from "@/lib/mock-data";
import { checkPatrolScanAccess } from "@/lib/patrol-access";
import { type JimpitanSession, type House, type PatrolSchedule, type JimpitanLog, type User } from "@/lib/types";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";

export default function JimpitanRekapPage() {
  const { user, hasPermission } = useAuth();
  const canVerify = hasPermission("jimpitan", "verify");
  const canGenerateQR = hasPermission("jimpitan", "generate_qr");

  const [sessions, setSessions] = useState<JimpitanSession[]>(mockJimpitanSessions);
  const [logsList, setLogsList] = useState<JimpitanLog[]>(mockJimpitanLogs);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);
  const [schedulesList, setSchedulesList] = useState<PatrolSchedule[]>(mockPatrolSchedules);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("js-1");
  const [now, setNow] = useState<Date | null>(null);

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

  const totalVerified = sessions
    .filter((s) => s.status === "verified")
    .reduce((sum, s) => sum + s.total_amount, 0);

  const waitingCount = sessions.filter((s) => s.status === "waiting_handover").length;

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
          <div className="overflow-x-auto">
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
                      <Button size="sm" variant="ghost" onClick={() => setSelectedSessionId(s.id)}>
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
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Log Scan Rumah (Sesi: {selectedSessionId})</CardTitle>
          <CardDescription>Detail nominal per rumah yang dipindai petugas ronda</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {logsList
              .filter((log) => log.session_id === selectedSessionId)
              .map((log) => (
              <div key={log.id} className="border border-border rounded-lg p-3 text-center">
                <p className="text-sm font-bold">{log.house?.block_number}</p>
                <p className="text-xs text-muted-foreground truncate">{log.house?.head_of_family}</p>
                <p className={cn("text-sm font-semibold mt-1", log.is_empty ? "text-muted-foreground" : "text-green-600")}>
                  {log.is_empty ? "Kosong" : formatCurrency(log.amount)}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
