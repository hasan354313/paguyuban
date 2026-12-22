"use client";

import React, { useState, useEffect } from "react";
import { Search, CheckCircle2, XCircle, Send, Filter, Info, AlertTriangle, Copy, Check, X, ExternalLink, Printer, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KuitansiCard, type KuitansiData } from "@/components/kuitansi-card";
import { generateKwitansiPdfBlob } from "@/lib/kuitansi-pdf";
import { useAuth } from "@/contexts/auth-context";
import { mockDuesBills, mockHouses, mockUsers } from "@/lib/mock-data";
import { DUES_BREAKDOWN, APP_NAME, APP_SHORT_NAME, APP_ADDRESS } from "@/lib/constants";
import { type DuesBill, type House } from "@/lib/types";
import { formatCurrency, formatDate, formatPeriodMonth, cn, getStatusBadgeColor, getStatusLabel, getRoleName } from "@/lib/utils";

export default function IuranWargaPage() {
  const { user, hasPermission } = useAuth();
  const canEdit = hasPermission("kas", "create");
  const isWarga = user?.role === "warga";

  const [bills, setBills] = useState<DuesBill[]>(mockDuesBills);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);
  const [recentPeriods, setRecentPeriods] = useState<string[]>([
    "2024-12", "2024-11", "2024-10", "2024-09", "2024-08",
  ]);
  const [generatedOlderPeriods, setGeneratedOlderPeriods] = useState<string[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState("2024-11");
  const [periodInitialized, setPeriodInitialized] = useState(false);

  useEffect(() => {
    const now = new Date();
    const recent: string[] = [];
    for (let i = 0; i < 5; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      recent.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
    }
    const older: string[] = [];
    for (let i = 5; i < 36; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      older.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
    }
    setRecentPeriods(recent);
    setGeneratedOlderPeriods(older);
    setSelectedPeriod(recent[0]);
    setPeriodInitialized(true);
  }, []);

  useEffect(() => {
    if (!periodInitialized) return;
    const query =
      selectedPeriod && selectedPeriod !== "all"
        ? `?period=${encodeURIComponent(selectedPeriod)}`
        : "";
    fetch(`/api/kas/iuran${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.bills)) setBills(data.bills);
        if (Array.isArray(data?.houses)) setHousesList(data.houses);
      })
      .catch(() => {});
  }, [periodInitialized, selectedPeriod]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [waPreviewBill, setWaPreviewBill] = useState<DuesBill | null>(null);
  const [waTargetPhone, setWaTargetPhone] = useState("");
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [printBill, setPrintBill] = useState<DuesBill | null>(null);

  const olderPeriods = Array.from(
    new Set([
      ...generatedOlderPeriods,
      ...bills.map((b) => b.period_month).filter((p) => !recentPeriods.includes(p)),
    ])
  )
    .filter((p) => !recentPeriods.includes(p))
    .sort((a, b) => b.localeCompare(a));

  // Kewajiban khusus rumah warga yang sedang login
  const getKasAmt = (b: DuesBill) => b.kas_amount ?? DUES_BREAKDOWN.kas_warga;
  const getCleanAmt = (b: DuesBill) =>
    b.cleanliness_amount ?? Math.max(0, b.amount - getKasAmt(b));

  const myHouse = user?.house || housesList.find((h) => h.id === user?.house_id);
  const myBills = bills.filter((b) => b.house_id === user?.house_id);
  const myUnpaidBills = myBills.filter((b) => b.status === "unpaid");
  const myTotalDue = myUnpaidBills.reduce((sum, b) => sum + b.amount, 0);
  const myTotalKasDue = myUnpaidBills.reduce((sum, b) => sum + getKasAmt(b), 0);
  const myTotalCleanDue = myUnpaidBills.reduce((sum, b) => sum + getCleanAmt(b), 0);

  // Filter daftar master (untuk pengurus semua rumah, untuk warga fokus rumah sendiri)
  const filteredBills = bills.filter((b) => {
    if (isWarga) {
      if (b.house_id !== user?.house_id) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      return true;
    }
    if (selectedPeriod !== "all" && b.period_month !== selectedPeriod) return false;
    if (statusFilter !== "all" && b.status !== statusFilter) return false;
    const house = b.house || housesList.find((h) => h.id === b.house_id);
    if (house?.joined_at && b.status === "unpaid" && b.period_month < house.joined_at.slice(0, 7)) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        house?.block_number.toLowerCase().includes(q) ||
        house?.head_of_family.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const paidBills = filteredBills.filter((b) => b.status === "paid");
  const paidCount = paidBills.length;
  const unpaidCount = filteredBills.filter((b) => b.status === "unpaid").length;
  const totalCollected = paidBills.reduce((s, b) => s + b.amount, 0);
  const totalKasCollected = paidBills.reduce((s, b) => s + getKasAmt(b), 0);
  const totalCleanCollected = paidBills.reduce((s, b) => s + getCleanAmt(b), 0);

  const handleToggleCleanliness = async (houseId: string, nextSubscribed: boolean) => {
    if (!canEdit) return;
    try {
      const res = await fetch("/api/kas/iuran", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_cleanliness",
          house_id: houseId,
          cleanliness_subscribed: nextSubscribed,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.house) {
        setHousesList((prev) => prev.map((h) => (h.id === houseId ? data.house : h)));
      }
      if (Array.isArray(data.bills)) {
        const updatedMap = new Map<string, DuesBill>(
          data.bills.map((b: DuesBill) => [b.id, b])
        );
        setBills((prev) => prev.map((b) => updatedMap.get(b.id) || b));
      }
    } catch {}
  };

  const handleMarkPaid = async (billId: string) => {
    try {
      const res = await fetch("/api/kas/iuran", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bill_id: billId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.bill) {
          setBills((prev) => prev.map((b) => (b.id === billId ? data.bill : b)));
          return;
        }
      }
    } catch {}

    setBills((prev) =>
      prev.map((b) =>
        b.id === billId
          ? { ...b, status: "paid", paid_at: new Date().toISOString(), received_by: user?.id || "usr-5" }
          : b
      )
    );
  };

  const formatWaPhone = (phone?: string | null): string | null => {
    if (!phone) return null;
    const digits = phone.replace(/\D/g, "");
    if (!digits) return null;
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    if (digits.startsWith("8")) return `62${digits}`;
    return digits;
  };

  const formatReceiptNo = (billId: string) =>
    billId.toUpperCase().replace(/^DUES(?:-HOUSE)?/i, "BTT");

  const buildReceiptText = (bill: DuesBill, house?: House) => {
    const kasAmt = getKasAmt(bill);
    const cleanAmt = getCleanAmt(bill);
    const paidDateText = bill.paid_at ? formatDate(bill.paid_at) : "-";
    return [
      "*KWITANSI DIGITAL PEMBAYARAN IURAN*",
      `*${APP_NAME} (${APP_SHORT_NAME})*`,
      `_${APP_ADDRESS}_`,
      "─────────────────────────",
      `No. Kwitansi : #${formatReceiptNo(bill.id)}`,
      `Blok / Rumah : ${house?.block_number || "-"}`,
      `Kepala Kel.  : ${house?.head_of_family || "-"}`,
      `Periode      : ${formatPeriodMonth(bill.period_month)}`,
      `Tgl Bayar    : ${paidDateText}`,
      "─────────────────────────",
      "*Rincian Pembayaran:*",
      `• Uang Kas Warga (Wajib) : ${formatCurrency(kasAmt)}`,
      `• Langganan Kebersihan   : ${cleanAmt > 0 ? formatCurrency(cleanAmt) : "Tidak Berlangganan (Rp 0)"}`,
      "─────────────────────────",
      `*Total Dibayar : ${formatCurrency(bill.amount)}*`,
      "*Status        : LUNAS ✅*",
      "─────────────────────────",
      "Terima kasih atas partisipasi dan ketertiban pembayaran iuran warga.",
    ].join("\n");
  };

  const handleOpenWaPreview = (bill: DuesBill) => {
    const house = bill.house || housesList.find((h) => h.id === bill.house_id);
    setWaTargetPhone(house?.phone_wa || "");
    setCopiedReceipt(false);
    setWaPreviewBill(bill);
  };

  const waPreviewHouse = waPreviewBill
    ? waPreviewBill.house || housesList.find((h) => h.id === waPreviewBill.house_id)
    : undefined;
  const waPreviewText = waPreviewBill ? buildReceiptText(waPreviewBill, waPreviewHouse) : "";
  const waNormalizedPhone = formatWaPhone(waTargetPhone);
  const waHref = waNormalizedPhone
    ? `https://wa.me/${waNormalizedPhone}?text=${encodeURIComponent(waPreviewText)}`
    : null;

  const buildKuitansiDataForBill = (bill: DuesBill, house?: House): KuitansiData => {
    const pReceiver = bill.received_by ? mockUsers.find((u) => u.id === bill.received_by) : undefined;
    const kasAmt = getKasAmt(bill);
    const cleanAmt = getCleanAmt(bill);
    return {
      receiptNumber: formatReceiptNo(bill.id),
      receiptDate: (bill.paid_at ? formatDate(bill.paid_at) : formatDate(new Date())).toUpperCase(),
      receivedFromName: house?.head_of_family || "Warga Perumahan",
      receivedFromAddress: `Blok ${house?.block_number || "-"}, Perumahan Bukit Tentrem`,
      amount: bill.amount,
      purpose:
        cleanAmt > 0
          ? `Pembayaran Iuran Bulanan ${APP_NAME} periode ${formatPeriodMonth(
              bill.period_month
            )} (Uang Kas Warga ${formatCurrency(kasAmt)} + Langganan Kebersihan ${formatCurrency(
              cleanAmt
            )}).`
          : `Pembayaran Iuran Wajib Kas Warga ${APP_NAME} periode ${formatPeriodMonth(
              bill.period_month
            )} (${formatCurrency(kasAmt)}, Tanpa Langganan Kebersihan).`,
      receiverName: pReceiver?.full_name || user?.full_name || "Bendahara Paguyuban",
      receiverRole: pReceiver
        ? getRoleName(pReceiver.role)
        : user
        ? getRoleName(user.role)
        : "Bendahara Paguyuban",
    };
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleDownloadPdfOnly = async () => {
    if (!waPreviewBill || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const kData = buildKuitansiDataForBill(waPreviewBill, waPreviewHouse);
      const blob = await generateKwitansiPdfBlob(kData);
      const safeBlock = (waPreviewHouse?.block_number || "Warga").replace(/[^a-zA-Z0-9-]/g, "");
      triggerBlobDownload(blob, `Kwitansi-PATREM-${safeBlock}-${waPreviewBill.period_month}.pdf`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSendPdfToWa = async () => {
    if (!waPreviewBill || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const kData = buildKuitansiDataForBill(waPreviewBill, waPreviewHouse);
      const blob = await generateKwitansiPdfBlob(kData);
      const safeBlock = (waPreviewHouse?.block_number || "Warga").replace(/[^a-zA-Z0-9-]/g, "");
      const filename = `Kwitansi-PATREM-${safeBlock}-${waPreviewBill.period_month}.pdf`;
      const pdfFile = new File([blob], filename, { type: "application/pdf" });

      // Di HP/browser yang mendukung Web Share API file, langsung buka share sheet untuk pilih WhatsApp
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Kwitansi Iuran Blok ${waPreviewHouse?.block_number || "-"}`,
            text: waPreviewText,
          });
          return;
        } catch {
          // Jika dibatalkan atau tidak didukung, lanjut download + buka chat WA
        }
      }

      // Download PDF lalu buka chat WhatsApp warga tujuan
      triggerBlobDownload(blob, filename);
      if (waHref) {
        window.open(waHref, "_blank", "noopener,noreferrer");
      }
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleCopyReceipt = async () => {
    if (!waPreviewText) return;
    try {
      await navigator.clipboard.writeText(waPreviewText);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {isWarga ? "Iuran Warga Saya" : "Master Iuran Warga"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isWarga
            ? `Informasi kewajiban & riwayat pembayaran iuran rumah Blok ${myHouse?.block_number || "-"}`
            : "Tracking pembayaran iuran bulanan per blok/no. rumah (tersinkronisasi untuk Ketua, Wakil & Bendahara)"}
        </p>
      </div>

      {/* Info Rincian Nominal Iuran */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
              Ketentuan Iuran Bulanan: Kas Warga Wajib {formatCurrency(DUES_BREAKDOWN.kas_warga)} / bulan
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
              Rincian: <strong>{formatCurrency(DUES_BREAKDOWN.kas_warga)}</strong> Kas Warga (Wajib Semua Warga) +{" "}
              <strong>{formatCurrency(DUES_BREAKDOWN.kebersihan)}</strong> Langganan Kebersihan (Opsional, Total{" "}
              <strong>{formatCurrency(DUES_BREAKDOWN.total)}</strong> jika berlangganan)
            </p>
          </div>
        </div>
      </div>

      {/* Kewajiban Iuran Khusus Warga */}
      {isWarga && (
        <Card className={cn("border-2", myUnpaidBills.length > 0 ? "border-red-300 dark:border-red-900" : "border-green-300 dark:border-green-900")}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {myUnpaidBills.length > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                )}
                <CardTitle className="text-base">
                  {myUnpaidBills.length > 0
                    ? `Kewajiban yang Perlu Dibayar (${myUnpaidBills.length} Bulan)`
                    : "Semua Kewajiban Iuran Lunas"}
                </CardTitle>
              </div>
              <span className={cn("text-xl font-bold", myUnpaidBills.length > 0 ? "text-red-600" : "text-green-600")}>
                {formatCurrency(myTotalDue)}
              </span>
            </div>
            <CardDescription>
              {myUnpaidBills.length > 0
                ? `Rincian total: ${formatCurrency(myTotalKasDue)} Kas Warga + ${formatCurrency(myTotalCleanDue)} Kebersihan`
                : "Terima kasih atas partisipasi Anda membayar iuran tepat waktu."}
            </CardDescription>
          </CardHeader>
          {myUnpaidBills.length > 0 && (
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myUnpaidBills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3 rounded-lg bg-red-50/70 dark:bg-red-900/10 border border-red-200 dark:border-red-800">
                    <div>
                      <p className="text-sm font-semibold">{formatPeriodMonth(b.period_month)}</p>
                      <p className="text-xs text-muted-foreground">
                        Kas {formatCurrency(getKasAmt(b))} +{" "}
                        {getCleanAmt(b) > 0
                          ? `Kebersihan ${formatCurrency(getCleanAmt(b))}`
                          : "Tanpa Kebersihan"}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-red-600">{formatCurrency(b.amount)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* Period & Filter */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          {!isWarga ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {recentPeriods.map((p) => (
                <Button
                  key={p}
                  variant={selectedPeriod === p ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedPeriod(p)}
                >
                  {formatPeriodMonth(p)}
                </Button>
              ))}
              <select
                aria-label="Pilih bulan sebelumnya"
                className={cn(
                  "h-9 rounded-lg border px-3 text-xs sm:text-sm font-medium bg-background",
                  !recentPeriods.includes(selectedPeriod)
                    ? "border-primary text-primary ring-1 ring-primary"
                    : "border-input text-foreground"
                )}
                value={!recentPeriods.includes(selectedPeriod) ? selectedPeriod : ""}
                onChange={(e) => {
                  if (e.target.value) setSelectedPeriod(e.target.value);
                }}
              >
                <option value="">Bulan Sebelumnya...</option>
                <option value="all">Semua Bulan (Rekap Total)</option>
                {olderPeriods.map((p) => (
                  <option key={p} value={p}>
                    {formatPeriodMonth(p)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-sm font-medium text-muted-foreground">
              Riwayat Tagihan Rumah Blok {myHouse?.block_number}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
            {!isWarga && (
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Cari blok atau nama..."
                  className="pl-9 h-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}
            <select
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "paid" | "unpaid")}
            >
              <option value="all">Semua Status</option>
              <option value="paid">Lunas</option>
              <option value="unpaid">Belum Bayar</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      {!isWarga && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
              <div>
                <p className="text-xs text-muted-foreground">Rumah Lunas</p>
                <p className="text-xl font-bold">{paidCount} Rumah</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <XCircle className="w-8 h-8 text-red-600" />
              <div>
                <p className="text-xs text-muted-foreground">Belum Bayar</p>
                <p className="text-xl font-bold">{unpaidCount} Rumah</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Filter className="w-8 h-8 text-blue-600" />
              <div>
                <p className="text-xs text-muted-foreground">Terkumpul ({formatPeriodMonth(selectedPeriod)})</p>
                <p className="text-xl font-bold text-green-600">{formatCurrency(totalCollected)}</p>
                <p className="text-[11px] text-muted-foreground">
                  Kas: {formatCurrency(totalKasCollected)} • Kebersihan: {formatCurrency(totalCleanCollected)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isWarga
              ? `Daftar Iuran Bulanan - Blok ${myHouse?.block_number}`
              : `Daftar Tagihan Iuran - ${formatPeriodMonth(selectedPeriod)}`}
          </CardTitle>
          <CardDescription>Menampilkan {filteredBills.length} catatan tagihan</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {filteredBills.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Tidak ada tagihan yang sesuai filter.
              </p>
            ) : (
              filteredBills.map((bill) => {
                const house = bill.house || housesList.find((h) => h.id === bill.house_id);
                const kasAmt = getKasAmt(bill);
                const cleanAmt = getCleanAmt(bill);
                const isSubscribed = house ? house.cleanliness_subscribed !== false : cleanAmt > 0;
                return (
                  <div key={bill.id} className="rounded-xl border border-border p-4 space-y-3 bg-background">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-base">
                          {isWarga ? formatPeriodMonth(bill.period_month) : `Blok ${house?.block_number || "-"}`}
                        </p>
                        <p className="text-xs text-muted-foreground">{house?.head_of_family || "-"}</p>
                      </div>
                      <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(bill.status))}>
                        {getStatusLabel(bill.status)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                      <div>
                        <span className="text-muted-foreground block">Kas (Wajib)</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(kasAmt)}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Kebersihan</span>
                        <label className="inline-flex items-center gap-1.5 mt-0.5 cursor-pointer">
                          {canEdit && house && (
                            <input
                              type="checkbox"
                              checked={isSubscribed}
                              aria-label={`Langganan kebersihan ${house.block_number}`}
                              onChange={(e) => handleToggleCleanliness(house.id, e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-input accent-primary"
                            />
                          )}
                          <span className={cn("font-semibold tabular-nums", cleanAmt === 0 && "text-muted-foreground")}>
                            {cleanAmt > 0 ? formatCurrency(cleanAmt) : "Rp 0 (Tidak)"}
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                      <div>
                        <span className="text-xs text-muted-foreground">Total: </span>
                        <span className="text-base font-bold tabular-nums">{formatCurrency(bill.amount)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 justify-end">
                        {bill.status === "unpaid" && canEdit && (
                          <Button size="sm" variant="success" onClick={() => handleMarkPaid(bill.id)}>
                            Tandai Lunas
                          </Button>
                        )}
                        {bill.status === "paid" && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => setPrintBill(bill)}>
                              <Printer className="w-3.5 h-3.5" /> Cetak
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleOpenWaPreview(bill)}>
                              <Send className="w-3.5 h-3.5" /> Kwitansi WA
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">{isWarga ? "Periode" : "Blok"}</th>
                  <th className="pb-3 px-2 font-medium">Kepala Keluarga</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Kas (Wajib)</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Langganan Kebersihan</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Total</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Status</th>
                  <th className="pb-3 px-2 font-medium text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBills.map((bill) => {
                  const house = bill.house || housesList.find((h) => h.id === bill.house_id);
                  const kasAmt = getKasAmt(bill);
                  const cleanAmt = getCleanAmt(bill);
                  const isSubscribed = house ? house.cleanliness_subscribed !== false : cleanAmt > 0;
                  return (
                    <tr key={bill.id} className="hover:bg-muted/50">
                      <td className="py-3 px-2 font-semibold whitespace-nowrap">
                        {isWarga ? formatPeriodMonth(bill.period_month) : house?.block_number}
                      </td>
                      <td className="py-3 px-2">{house?.head_of_family}</td>
                      <td className="py-3 px-2 text-muted-foreground tabular-nums whitespace-nowrap">{formatCurrency(kasAmt)}</td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {canEdit && house && (
                            <input
                              type="checkbox"
                              checked={isSubscribed}
                              title="Centang jika warga ini berlangganan kebersihan (Rp 40.000/bulan)"
                              aria-label={`Langganan kebersihan ${house.block_number}`}
                              onChange={(e) => handleToggleCleanliness(house.id, e.target.checked)}
                              className="h-4 w-4 rounded border-input cursor-pointer accent-primary"
                            />
                          )}
                          <span className={cn("text-xs tabular-nums", cleanAmt > 0 ? "text-muted-foreground" : "text-muted-foreground/70 italic")}>
                            {cleanAmt > 0 ? formatCurrency(cleanAmt) : "Rp 0 (Tidak)"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-2 font-semibold tabular-nums whitespace-nowrap">{formatCurrency(bill.amount)}</td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(bill.status))}>
                          {getStatusLabel(bill.status)}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {bill.status === "unpaid" && canEdit && (
                            <Button size="sm" variant="success" onClick={() => handleMarkPaid(bill.id)}>
                              Tandai Lunas
                            </Button>
                          )}
                          {bill.status === "paid" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => setPrintBill(bill)}>
                                <Printer className="w-3.5 h-3.5" />
                                Cetak
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleOpenWaPreview(bill)}>
                                <Send className="w-3.5 h-3.5" />
                                Kwitansi WA
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Modal Preview & Kirim Kwitansi PDF ke WA */}
      {waPreviewBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setWaPreviewBill(null)}
        >
          <Card
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4 border-b border-border">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="w-4 h-4 text-primary" />
                  Kirim Kwitansi PDF ke WhatsApp
                </CardTitle>
                <CardDescription className="mt-1">
                  Blok {waPreviewHouse?.block_number || "-"} — {waPreviewHouse?.head_of_family || "Warga"}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setWaPreviewBill(null)}
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  No. WhatsApp Tujuan (Otomatis dari Data Warga)
                </label>
                <Input
                  placeholder="Contoh: 081234567890"
                  value={waTargetPhone}
                  onChange={(e) => setWaTargetPhone(e.target.value)}
                  className="mt-1 font-mono"
                />
                {!waNormalizedPhone && (
                  <p className="text-[11px] text-destructive mt-1">
                    Nomor WhatsApp belum valid. Isi nomor tujuan terlebih dahulu untuk membuka WhatsApp.
                  </p>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Pratinjau Format Kwitansi PDF
                </label>
                <div className="mt-1 overflow-x-auto rounded-lg border border-border">
                  <KuitansiCard data={buildKuitansiDataForBill(waPreviewBill, waPreviewHouse)} />
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Klik <strong>Unduh PDF &amp; Kirim WA</strong> untuk mengunduh file PDF kwitansi (atau langsung bagikan lewat menu Share di HP) dan membuka chat WhatsApp warga.
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
                <Button type="button" variant="outline" onClick={handleCopyReceipt}>
                  {copiedReceipt ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  {copiedReceipt ? "Tersalin!" : "Salin Teks"}
                </Button>
                <Button type="button" variant="outline" disabled={isGeneratingPdf} onClick={handleDownloadPdfOnly}>
                  <Download className="w-4 h-4" />
                  {isGeneratingPdf ? "Membuat PDF..." : "Unduh PDF"}
                </Button>
                <Button
                  type="button"
                  disabled={!waHref || isGeneratingPdf}
                  onClick={handleSendPdfToWa}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <ExternalLink className="w-4 h-4" />
                  {isGeneratingPdf ? "Memproses..." : "Unduh PDF & Kirim WA"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      </div>

      {/* Popup Modal Cetak Kwitansi */}
      {printBill && (() => {
        const pHouse = printBill.house || housesList.find((h) => h.id === printBill.house_id);
        const kuitansiData = buildKuitansiDataForBill(printBill, pHouse);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:static print:bg-transparent print:p-0"
            onClick={() => setPrintBill(null)}
          >
            <div
              className="w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-3 print:max-h-none print:overflow-visible"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 bg-background rounded-xl border border-border px-4 py-3 print:hidden">
                <p className="text-sm font-semibold">
                  Pratinjau Cetak Kwitansi — Blok {pHouse?.block_number || "-"}
                </p>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => window.print()}>
                    <Printer className="w-4 h-4" />
                    Cetak Kwitansi
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPrintBill(null)} aria-label="Tutup popup">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <KuitansiCard data={kuitansiData} />
            </div>
          </div>
        );
      })()}
    </div>
  );
}
