"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import {
  Camera, CheckCircle2, Lock, AlertCircle, QrCode, Users, ArrowLeft, ClipboardCheck, ShieldAlert, Clock, RefreshCw, VideoOff, X
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockHouses, mockPatrolSchedules } from "@/lib/mock-data";
import { JIMPITAN_NOMINALS, PATROL_DAYS } from "@/lib/constants";
import { checkPatrolScanAccess } from "@/lib/patrol-access";
import { type PatrolDay, type PatrolAttendanceStatus, type House, type PatrolSchedule } from "@/lib/types";
import { formatCurrency, cn } from "@/lib/utils";

interface ScannedEntry {
  houseId: string;
  blockNumber: string;
  headOfFamily: string;
  amount: number;
  isEmpty: boolean;
  scannedAt: string;
}

interface MemberAttendanceDraft {
  status: PatrolAttendanceStatus;
  notes: string;
}

export default function JimpitanScanPage() {
  const { user } = useAuth();
  const [now, setNow] = useState<Date | null>(null);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);
  const [schedulesList, setSchedulesList] = useState<PatrolSchedule[]>(mockPatrolSchedules);
  const [selectedHouseId, setSelectedHouseId] = useState<string>(mockHouses[0].id);
  const [selectedNominal, setSelectedNominal] = useState<number>(2000);
  const [customNominal, setCustomNominal] = useState<string>("");
  const [isCustom, setIsCustom] = useState(false);
  const [isEmptyBox, setIsEmptyBox] = useState(false);
  const [scannedList, setScannedList] = useState<ScannedEntry[]>([]);
  const [step, setStep] = useState<"scanning" | "closing" | "closed">("scanning");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Absensi saat penutupan sesi
  const [patrolDay, setPatrolDay] = useState<PatrolDay>("senin");
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, MemberAttendanceDraft>>({});

  // Live Camera QR Scanner
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ token: string; time: number }>({ token: "", time: 0 });
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraState, setCameraState] = useState<"connecting" | "active" | "error">("connecting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const [detectedQrText, setDetectedQrText] = useState<string | null>(null);
  const [scanModalHouse, setScanModalHouse] = useState<House | null>(null);
  const isPopupOpenRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const current = new Date();
      setNow(current);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    fetch("/api/jimpitan/jadwal")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.houses?.length) setHousesList(data.houses);
        if (data?.schedules?.length) setSchedulesList(data.schedules);
      })
      .catch(() => {});
    return () => clearInterval(timer);
  }, []);

  const access = now
    ? checkPatrolScanAccess(user, now, { houses: housesList, schedules: schedulesList })
    : null;
  const isScanAllowed = Boolean(access?.allowed);

  useEffect(() => {
    if (access?.activePatrolDay) {
      setPatrolDay(access.activePatrolDay);
    }
  }, [access?.activePatrolDay]);

  // Otomatis hubungkan kamera device saat menu scan terbuka & akses diizinkan
  useEffect(() => {
    if (!isScanAllowed || step !== "scanning") {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastScanAt = 0;

    const startCamera = async () => {
      stopCamera();
      setCameraState("connecting");
      setCameraError(null);

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        setCameraError("Browser atau konteks koneksi saat ini tidak mendukung akses kamera (gunakan HTTPS atau localhost).");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setCameraState("active");

        const scanLoop = (ts: number) => {
          if (cancelled) return;
          if (!isPopupOpenRef.current && ts - lastScanAt >= 180) {
            lastScanAt = ts;
            const vid = videoRef.current;
            const cvs = canvasRef.current;
            if (vid && cvs && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
              cvs.width = vid.videoWidth;
              cvs.height = vid.videoHeight;
              const ctx = cvs.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, cvs.width, cvs.height);
                const imgData = ctx.getImageData(0, 0, cvs.width, cvs.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height, {
                  inversionAttempts: "dontInvert",
                });
                if (code?.data) {
                  const raw = code.data.trim();
                  const nowMs = Date.now();
                  if (
                    raw !== lastScannedRef.current.token ||
                    nowMs - lastScannedRef.current.time > 2500
                  ) {
                    lastScannedRef.current = { token: raw, time: nowMs };
                    setDetectedQrText(raw);
                    const matched = housesList.find(
                      (h) =>
                        h.qr_token.toLowerCase() === raw.toLowerCase() ||
                        h.block_number.toLowerCase() === raw.toLowerCase() ||
                        h.id.toLowerCase() === raw.toLowerCase()
                    );
                    if (matched && matched.status === "occupied") {
                      setSelectedHouseId(matched.id);
                      setIsEmptyBox(false);
                      setIsCustom(false);
                      setCustomNominal("");
                      setFeedback(null);
                      isPopupOpenRef.current = true;
                      setScanModalHouse(matched);
                    } else if (matched) {
                      setFeedback({
                        type: "error",
                        msg: `Rumah Blok ${matched.block_number} berstatus kosong/belum berpenghuni.`,
                      });
                    } else {
                      setFeedback({
                        type: "error",
                        msg: `QR "${raw}" tidak terdaftar pada data rumah.`,
                      });
                    }
                  }
                }
              }
            }
          }
          rafId = requestAnimationFrame(scanLoop);
        };

        rafId = requestAnimationFrame(scanLoop);
      } catch (err) {
        if (cancelled) return;
        setCameraState("error");
        const message =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Izin kamera ditolak oleh browser. Izinkan akses kamera lalu klik Hubungkan Ulang."
            : err instanceof Error && err.name === "NotFoundError"
            ? "Kamera tidak ditemukan pada perangkat ini. Anda tetap dapat memilih rumah secara manual di bawah."
            : "Tidak dapat mengakses kamera perangkat. Pastikan kamera tidak dipakai aplikasi lain.";
        setCameraError(message);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [isScanAllowed, step, facingMode, cameraRetryKey, housesList, stopCamera]);

  if (!now || !access) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center text-sm text-muted-foreground">
        Memeriksa jadwal & waktu ronda...
      </div>
    );
  }

  if (!access.allowed) {
    return (
      <div className="space-y-6 max-w-xl mx-auto">
        <Card className="border-red-300 dark:border-red-900">
          <CardHeader className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-red-600" />
            </div>
            <CardTitle className="text-xl text-red-700 dark:text-red-400">
              Akses Scan QR Ditutup
            </CardTitle>
            <CardDescription>
              {access.reason === "not_scheduled_tonight"
                ? "Anda bukan anggota ronda yang bertugas pada malam ini."
                : "Scanner hanya aktif pada jam operasional ronda malam (19:00 – 05:00)."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-xl bg-muted/50 border border-border p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Waktu Sekarang</span>
                <span className="font-mono font-semibold">
                  {access.currentDateFormatted}, {access.currentTimeFormatted}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Grup Bertugas Malam Ini</span>
                <span className="font-semibold text-primary">Grup {access.activePatrolLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jadwal Ronda Anda ({user?.full_name})</span>
                <span className="font-semibold">{access.userPatrolLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jam Operasional Scan</span>
                <span className="font-medium inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> 19:00 – 05:00 WIB
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Link href="/jimpitan">
                <Button variant="outline" className="w-full sm:w-auto">
                  <ArrowLeft className="w-4 h-4" /> Kembali ke Rekap Jimpitan
                </Button>
              </Link>
              <Link href="/jimpitan/jadwal">
                <Button className="w-full sm:w-auto">Lihat Jadwal Ronda</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const occupiedHouses = housesList.filter((h) => h.status === "occupied");
  const alreadyScannedIds = new Set(scannedList.map((s) => s.houseId));
  const totalCollected = scannedList.reduce((acc, s) => acc + s.amount, 0);
  const emptyCount = scannedList.filter((s) => s.isEmpty).length;

  const groupMembers = occupiedHouses.filter((h) => h.patrol_group === patrolDay);

  const getMemberStatus = (houseId: string): PatrolAttendanceStatus => {
    return attendanceDraft[houseId]?.status || "hadir";
  };

  const getMemberNotes = (houseId: string): string => {
    return attendanceDraft[houseId]?.notes || "";
  };

  const setMemberStatus = (houseId: string, status: PatrolAttendanceStatus) => {
    setAttendanceDraft((prev) => ({
      ...prev,
      [houseId]: { status, notes: prev[houseId]?.notes || "" },
    }));
  };

  const setMemberNotes = (houseId: string, notes: string) => {
    setAttendanceDraft((prev) => ({
      ...prev,
      [houseId]: { status: prev[houseId]?.status || "hadir", notes },
    }));
  };

  const closeScanPopup = () => {
    isPopupOpenRef.current = false;
    setScanModalHouse(null);
    lastScannedRef.current = { token: "", time: 0 };
  };

  const openManualPopup = () => {
    const house = occupiedHouses.find((h) => h.id === selectedHouseId);
    if (!house) return;
    setIsEmptyBox(false);
    setIsCustom(false);
    setCustomNominal("");
    setFeedback(null);
    isPopupOpenRef.current = true;
    setScanModalHouse(house);
  };

  const handleSaveScan = () => {
    if (step !== "scanning") return;

    const targetHouse = scanModalHouse || occupiedHouses.find((h) => h.id === selectedHouseId);
    if (!targetHouse) return;

    // Anti-duplikasi harian
    if (alreadyScannedIds.has(targetHouse.id)) {
      setFeedback({
        type: "error",
        msg: "Rumah ini sudah di-scan pada malam ini! Anti-duplikasi aktif.",
      });
      closeScanPopup();
      return;
    }

    const finalAmount = isEmptyBox
      ? 0
      : isCustom
      ? parseInt(customNominal || "0", 10)
      : selectedNominal;

    if (!isEmptyBox && (!finalAmount || finalAmount <= 0)) {
      setFeedback({ type: "error", msg: "Masukkan nominal yang valid atau pilih Kosong." });
      return;
    }

    const entry: ScannedEntry = {
      houseId: targetHouse.id,
      blockNumber: targetHouse.block_number,
      headOfFamily: targetHouse.head_of_family,
      amount: finalAmount,
      isEmpty: isEmptyBox,
      scannedAt: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    };

    setScannedList((prev) => [entry, ...prev]);
    setFeedback({
      type: "success",
      msg: `Berhasil mencatat ${targetHouse.block_number}: ${isEmptyBox ? "Kosong" : formatCurrency(finalAmount)}. Silakan scan QR rumah berikutnya.`,
    });

    const nextHouse = occupiedHouses.find((h) => h.id !== targetHouse.id && !alreadyScannedIds.has(h.id));
    if (nextHouse) setSelectedHouseId(nextHouse.id);
    setIsEmptyBox(false);
    setCustomNominal("");
    closeScanPopup();
  };

  const handleOpenClosing = () => {
    setFeedback(null);
    setStep("closing");
  };

  const handleConfirmCloseSession = async () => {
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const patrolDate = `${yyyy}-${mm}-${dd}`;

    try {
      const res = await fetch("/api/jimpitan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patrol_date: patrolDate,
          scanned_entries: scannedList.map((s) => ({
            houseId: s.houseId,
            amount: s.amount,
            isEmpty: s.isEmpty,
          })),
          attendances: groupMembers.map((m) => ({
            houseId: m.id,
            status: getMemberStatus(m.id),
            notes: getMemberNotes(m.id),
          })),
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        setFeedback({
          type: "error",
          msg: errData?.error || "Gagal menyimpan sesi ronda & absensi ke database.",
        });
        return;
      }
    } catch {
      setFeedback({
        type: "error",
        msg: "Tidak dapat terhubung ke server untuk menyimpan absensi & sesi ronda.",
      });
      return;
    }

    setStep("closed");
    setFeedback({
      type: "success",
      msg: `Sesi Ronda ditutup! Nominal jimpitan ${formatCurrency(totalCollected)} (Menunggu Setoran) & absensi ${groupMembers.length} anggota berhasil disimpan.`,
    });
  };

  // ============================================================================
  // VIEW 2: HALAMAN PENUTUPAN SESI RONDA (NOMINAL JIMPITAN + ABSENSI ANGGOTA)
  // ============================================================================
  if (step === "closing") {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Penutupan Sesi Ronda & Absensi</h1>
            <p className="text-sm text-muted-foreground">
              Petugas Penutup: <strong>{user?.full_name}</strong> • Periksa nominal jimpitan dan absen anggota ronda
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setStep("scanning")}>
            <ArrowLeft className="w-4 h-4" /> Kembali Scan
          </Button>
        </div>

        {/* Nominal Jimpitan Summary */}
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Ringkasan Nominal Jimpitan Malam Ini</CardTitle>
            <CardDescription>Cocokkan total uang fisik sebelum diserahkan ke Bendahara</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <p className="text-xs text-muted-foreground">Total Nominal Jimpitan</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totalCollected)}</p>
            </div>
            <div className="p-4 rounded-xl bg-muted/50 border border-border">
              <p className="text-xs text-muted-foreground">Rumah Ter-scan</p>
              <p className="text-2xl font-bold mt-1">{scannedList.length} Rumah</p>
            </div>
            <div className="p-4 rounded-xl bg-muted/50 border border-border">
              <p className="text-xs text-muted-foreground">Kotak Kosong</p>
              <p className="text-2xl font-bold text-muted-foreground mt-1">{emptyCount} Rumah</p>
            </div>
          </CardContent>
        </Card>

        {/* Absensi Anggota Ronda pada Saat Penutupan */}
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  Absensi Anggota Ronda
                </CardTitle>
                <CardDescription>
                  Tandai anggota grup ronda yang datang atau tanpa keterangan pada malam ini
                </CardDescription>
              </div>
              <select
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium"
                value={patrolDay}
                onChange={(e) => setPatrolDay(e.target.value as PatrolDay)}
              >
                {PATROL_DAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    Grup {d.label}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {groupMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Belum ada anggota di grup malam ini.
              </p>
            ) : (
              groupMembers.map((member) => {
                const currentStatus = getMemberStatus(member.id);
                return (
                  <div
                    key={member.id}
                    className="p-3 rounded-xl border border-border flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold">
                        {member.block_number} - {member.head_of_family}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Grup {PATROL_DAYS.find((d) => d.value === patrolDay)?.label}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={currentStatus === "hadir" ? "success" : "outline"}
                          onClick={() => setMemberStatus(member.id, "hadir")}
                        >
                          Datang
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={currentStatus === "izin" ? "warning" : "outline"}
                          onClick={() => setMemberStatus(member.id, "izin")}
                        >
                          Izin
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={currentStatus === "alfa" ? "destructive" : "outline"}
                          onClick={() => setMemberStatus(member.id, "alfa")}
                        >
                          Tanpa Keterangan
                        </Button>
                      </div>
                      <Input
                        placeholder="Catatan (opsional)..."
                        className="h-8 text-xs sm:w-44"
                        value={getMemberNotes(member.id)}
                        onChange={(e) => setMemberNotes(member.id, e.target.value)}
                      />
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-4 flex justify-end gap-2 border-t border-border">
              <Button variant="outline" onClick={() => setStep("scanning")}>
                Batal
              </Button>
              <Button variant="success" onClick={handleConfirmCloseSession}>
                <Lock className="w-4 h-4" />
                Simpan Absensi & Tutup Sesi Ronda
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ============================================================================
  // VIEW 3: KONFIRMASI SETELAH SESI DITUTUP
  // ============================================================================
  if (step === "closed") {
    const hadirCount = groupMembers.filter((m) => getMemberStatus(m.id) === "hadir").length;
    const izinCount = groupMembers.filter((m) => getMemberStatus(m.id) === "izin").length;
    const alfaCount = groupMembers.filter((m) => getMemberStatus(m.id) === "alfa").length;

    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <Card className="border-green-400">
          <CardHeader className="text-center">
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-2" />
            <CardTitle className="text-xl">Sesi Ronda Berhasil Ditutup</CardTitle>
            <CardDescription>
              Data nominal jimpitan dan hasil absensi anggota telah dikunci.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 text-center">
              <p className="text-xs text-muted-foreground">Total Uang Jimpitan (Menunggu Setoran ke Bendahara)</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{formatCurrency(totalCollected)}</p>
              <p className="text-xs text-muted-foreground mt-1">Dari {scannedList.length} rumah yang di-scan</p>
            </div>

            <div className="border border-border rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-primary" />
                Rekap Absensi Grup {PATROL_DAYS.find((d) => d.value === patrolDay)?.label}
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-lg bg-green-50 text-green-800 font-semibold">Datang: {hadirCount}</div>
                <div className="p-2 rounded-lg bg-yellow-50 text-yellow-800 font-semibold">Izin: {izinCount}</div>
                <div className="p-2 rounded-lg bg-red-50 text-red-800 font-semibold">Tanpa Keterangan: {alfaCount}</div>
              </div>
              <div className="divide-y divide-border text-sm">
                {groupMembers.map((m) => {
                  const st = getMemberStatus(m.id);
                  return (
                    <div key={m.id} className="py-2 flex items-center justify-between">
                      <span>
                        <strong>{m.block_number}</strong> - {m.head_of_family}
                      </span>
                      <span
                        className={cn(
                          "text-xs px-2.5 py-0.5 rounded-full font-medium",
                          st === "hadir"
                            ? "bg-green-100 text-green-800"
                            : st === "izin"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-red-100 text-red-800"
                        )}
                      >
                        {st === "hadir" ? "Datang" : st === "izin" ? "Izin" : "Tanpa Keterangan"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Link href="/jimpitan">
                <Button variant="outline" className="w-full sm:w-auto">Lihat Rekap Setoran</Button>
              </Link>
              <Link href="/jimpitan/absensi">
                <Button className="w-full sm:w-auto">Lihat Hasil Presensi</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ============================================================================
  // VIEW 1: SCANNER QR JIMPITAN
  // ============================================================================
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Scan QR Jimpitan Ronda</h1>
        <p className="text-sm text-muted-foreground">
          Petugas: <strong>{user?.full_name}</strong> • Mobile-Friendly QR Scanner
        </p>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={cn(
            "rounded-xl p-4 flex items-center gap-3 border",
            feedback.type === "success"
              ? "bg-green-50 dark:bg-green-900/20 border-green-200 text-green-800 dark:text-green-200"
              : "bg-red-50 dark:bg-red-900/20 border-red-200 text-red-800 dark:text-red-200"
          )}
        >
          {feedback.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <p className="text-sm font-medium">{feedback.msg}</p>
        </div>
      )}

      {/* Scanner Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Camera className="w-5 h-5 text-primary" />
            Kamera Scanner QR Rumah
          </CardTitle>
          <CardDescription>
            Arahkan kamera ke stiker QR di kotak jimpitan rumah, atau pilih rumah secara manual untuk simulasi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Live Device Camera Viewfinder */}
          <div className="space-y-2">
            <div className="relative bg-slate-950 rounded-xl h-72 sm:h-80 flex flex-col items-center justify-center text-white overflow-hidden border border-border">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={cn(
                  "w-full h-full object-cover",
                  cameraState === "active" ? "block" : "hidden"
                )}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraState === "active" && (
                <>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-40 h-40 border-2 border-dashed border-emerald-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg text-xs">
                    <span className="text-emerald-300 font-medium truncate">
                      {detectedQrText ? `QR terakhir: ${detectedQrText}` : "Kamera aktif • Arahkan ke QR Rumah"}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 px-2 text-xs shrink-0"
                      onClick={() => setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))}
                    >
                      <RefreshCw className="w-3 h-3" /> Ganti Kamera
                    </Button>
                  </div>
                </>
              )}

              {cameraState === "connecting" && (
                <div className="flex flex-col items-center justify-center p-4 text-center">
                  <div className="w-28 h-28 border-2 border-dashed border-blue-400 rounded-xl flex items-center justify-center animate-pulse">
                    <QrCode className="w-12 h-12 text-blue-400/80" />
                  </div>
                  <p className="text-xs text-slate-300 mt-3">Menghubungkan ke kamera perangkat...</p>
                </div>
              )}

              {cameraState === "error" && (
                <div className="flex flex-col items-center justify-center p-4 text-center space-y-2.5 max-w-sm">
                  <VideoOff className="w-10 h-10 text-amber-400" />
                  <p className="text-xs text-slate-200">{cameraError}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setCameraRetryKey((k) => k + 1)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Hubungkan Ulang Kamera
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Fallback Manual / Simulasi jika kamera tidak dipakai */}
          <div className="pt-2 border-t border-border">
            <label className="text-xs font-medium text-muted-foreground">
              Pilih Rumah Manual (Cadangan / Simulasi)
            </label>
            <div className="mt-1.5 flex flex-col sm:flex-row gap-2">
              <select
                className="flex h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm font-medium"
                value={selectedHouseId}
                onChange={(e) => setSelectedHouseId(e.target.value)}
              >
                {occupiedHouses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.block_number} - {h.head_of_family} {alreadyScannedIds.has(h.id) ? "✓ (Sudah Scan)" : ""}
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" className="h-10 shrink-0" onClick={openManualPopup}>
                Input Nominal
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Session Summary & Close */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Rekap Malam Ini ({scannedList.length} Rumah)</CardTitle>
            <CardDescription>
              Total Uang Fisik: <strong className="text-green-600">{formatCurrency(totalCollected)}</strong>
            </CardDescription>
          </div>
          <Button variant="warning" size="sm" onClick={handleOpenClosing}>
            <Lock className="w-4 h-4" />
            Tutup Sesi Ronda
          </Button>
        </CardHeader>
        <CardContent>
          {scannedList.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Belum ada rumah yang di-scan malam ini.
            </p>
          ) : (
            <div className="space-y-2">
              {scannedList.map((item) => (
                <div key={item.houseId} className="flex items-center justify-between py-2 border-b border-border last:border-0 text-sm">
                  <div>
                    <span className="font-semibold">{item.blockNumber}</span> - {item.headOfFamily}
                    <span className="text-xs text-muted-foreground ml-2">({item.scannedAt})</span>
                  </div>
                  <span className={cn("font-semibold", item.isEmpty ? "text-muted-foreground" : "text-green-600")}>
                    {item.isEmpty ? "Kosong" : formatCurrency(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      {/* Popup Hasil Scan QR & Input Nominal */}
      {scanModalHouse && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-popup-title"
        >
          <Card className="w-full max-w-md shadow-2xl border-primary/40 animate-in fade-in zoom-in-95 duration-150">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 mb-2">
                    <QrCode className="w-3.5 h-3.5" /> Hasil Scan QR Terbaca
                  </span>
                  <CardTitle id="scan-popup-title" className="text-xl">
                    Blok {scanModalHouse.block_number}
                  </CardTitle>
                  <CardDescription className="text-sm font-medium text-foreground mt-0.5">
                    {scanModalHouse.head_of_family}
                  </CardDescription>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    Kode QR: {scanModalHouse.qr_token}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={closeScanPopup}
                  aria-label="Tutup popup"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {alreadyScannedIds.has(scanModalHouse.id) ? (
                <div className="space-y-3">
                  <div className="rounded-xl p-3.5 bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Rumah ini sudah di-scan malam ini</p>
                      <p className="text-xs opacity-90 mt-0.5">
                        Anti-duplikasi aktif. Silakan lanjut memindai QR rumah berikutnya.
                      </p>
                    </div>
                  </div>
                  <Button type="button" className="w-full h-11" onClick={closeScanPopup}>
                    Lanjut Scan QR Berikutnya
                  </Button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Masukkan Nominal Jimpitan
                    </label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {JIMPITAN_NOMINALS.map((nom) => (
                        <Button
                          key={nom}
                          type="button"
                          variant={!isCustom && !isEmptyBox && selectedNominal === nom ? "default" : "outline"}
                          onClick={() => {
                            setSelectedNominal(nom);
                            setIsCustom(false);
                            setIsEmptyBox(false);
                          }}
                        >
                          {formatCurrency(nom)}
                        </Button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <Button
                        type="button"
                        variant={isCustom && !isEmptyBox ? "default" : "outline"}
                        onClick={() => {
                          setIsCustom(true);
                          setIsEmptyBox(false);
                        }}
                      >
                        Nominal Custom
                      </Button>
                      <Button
                        type="button"
                        variant={isEmptyBox ? "destructive" : "outline"}
                        onClick={() => {
                          setIsEmptyBox(true);
                          setIsCustom(false);
                        }}
                      >
                        Kosong / Tidak Ada
                      </Button>
                    </div>

                    {isCustom && !isEmptyBox && (
                      <Input
                        type="number"
                        autoFocus
                        placeholder="Masukkan nominal (Rp)"
                        className="mt-2 h-11"
                        value={customNominal}
                        onChange={(e) => setCustomNominal(e.target.value)}
                      />
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="sm:w-1/3 h-11"
                      onClick={closeScanPopup}
                    >
                      Scan Ulang
                    </Button>
                    <Button
                      type="button"
                      className="sm:flex-1 h-11 text-sm font-semibold"
                      onClick={handleSaveScan}
                    >
                      Simpan & Lanjut Scan QR Berikutnya
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
