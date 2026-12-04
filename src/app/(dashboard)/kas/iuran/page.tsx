"use client";

import React, { useState, useEffect } from "react";
import { Search, CheckCircle2, XCircle, Send, Filter, Info, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockDuesBills, mockHouses } from "@/lib/mock-data";
import { DUES_BREAKDOWN } from "@/lib/constants";
import { type DuesBill, type House } from "@/lib/types";
import { formatCurrency, formatPeriodMonth, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";

export default function IuranWargaPage() {
  const { user, hasPermission } = useAuth();
  const canEdit = hasPermission("kas", "create");
  const isWarga = user?.role === "warga";

  const [bills, setBills] = useState<DuesBill[]>(mockDuesBills);
  const [housesList, setHousesList] = useState<House[]>(mockHouses);

  useEffect(() => {
    fetch("/api/kas/iuran")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.bills)) setBills(data.bills);
        if (Array.isArray(data?.houses)) setHousesList(data.houses);
      })
      .catch(() => {});
  }, []);
  const [selectedPeriod, setSelectedPeriod] = useState("2024-11");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid">("all");

  const periods = ["2024-12", "2024-11", "2024-10", "2024-09", "2024-08"];

  // Kewajiban khusus rumah warga yang sedang login
  const myHouse = user?.house || housesList.find((h) => h.id === user?.house_id);
  const myBills = bills.filter((b) => b.house_id === user?.house_id);
  const myUnpaidBills = myBills.filter((b) => b.status === "unpaid");
  const myTotalDue = myUnpaidBills.length * DUES_BREAKDOWN.total;

  // Filter daftar master (untuk pengurus semua rumah, untuk warga fokus rumah sendiri)
  const filteredBills = bills.filter((b) => {
    if (isWarga) {
      if (b.house_id !== user?.house_id) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      return true;
    }
    if (b.period_month !== selectedPeriod) return false;
    if (statusFilter !== "all" && b.status !== statusFilter) return false;
    const house = b.house || mockHouses.find((h) => h.id === b.house_id);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        house?.block_number.toLowerCase().includes(q) ||
        house?.head_of_family.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const paidCount = filteredBills.filter((b) => b.status === "paid").length;
  const unpaidCount = filteredBills.filter((b) => b.status === "unpaid").length;
  const totalCollected = filteredBills.filter((b) => b.status === "paid").reduce((s, b) => s + b.amount, 0);
  const totalKasCollected = paidCount * DUES_BREAKDOWN.kas_warga;
  const totalCleanCollected = paidCount * DUES_BREAKDOWN.kebersihan;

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

  const handleSendWA = (bill: DuesBill) => {
    const house = bill.house || mockHouses.find((h) => h.id === bill.house_id);
    const msg = encodeURIComponent(
      `Kuitansi Digital Paguyuban Perumahan Bukit Tentrem (PATREM)\nJambean, Triwidadi, Pajangan, Bantul\n\nBlok: ${house?.block_number}\nNama: ${house?.head_of_family}\nPeriode: ${formatPeriodMonth(bill.period_month)}\nRincian:\n- Uang Kas Warga: ${formatCurrency(DUES_BREAKDOWN.kas_warga)}\n- Uang Kebersihan: ${formatCurrency(DUES_BREAKDOWN.kebersihan)}\nTotal Nominal: ${formatCurrency(bill.amount)}\nStatus: LUNAS\nTerima kasih.`
    );
    window.open(`https://wa.me/${house?.phone_wa?.replace(/^0/, "62")}?text=${msg}`, "_blank");
  };

  return (
    <div className="space-y-6">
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
              Ketentuan Nominal Iuran Bulanan: {formatCurrency(DUES_BREAKDOWN.total)} / bulan
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
              Rincian: <strong>{formatCurrency(DUES_BREAKDOWN.kas_warga)}</strong> Uang Kas Warga +{" "}
              <strong>{formatCurrency(DUES_BREAKDOWN.kebersihan)}</strong> Uang Kebersihan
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
                ? `Rincian total: ${formatCurrency(myUnpaidBills.length * DUES_BREAKDOWN.kas_warga)} Kas Warga + ${formatCurrency(myUnpaidBills.length * DUES_BREAKDOWN.kebersihan)} Kebersihan`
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
                        Kas {formatCurrency(DUES_BREAKDOWN.kas_warga)} + Kebersihan {formatCurrency(DUES_BREAKDOWN.kebersihan)}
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
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        {!isWarga ? (
          <div className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <Button
                key={p}
                variant={selectedPeriod === p ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedPeriod(p)}
              >
                {formatPeriodMonth(p)}
              </Button>
            ))}
          </div>
        ) : (
          <div className="text-sm font-medium text-muted-foreground">
            Riwayat Tagihan Rumah Blok {myHouse?.block_number} (2024)
          </div>
        )}

        <div className="flex gap-2 w-full sm:w-auto">
          {!isWarga && (
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder="Cari blok atau nama..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}
          <select
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "paid" | "unpaid")}
          >
            <option value="all">Semua Status</option>
            <option value="paid">Lunas</option>
            <option value="unpaid">Belum Bayar</option>
          </select>
        </div>
      </div>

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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">{isWarga ? "Periode" : "Blok"}</th>
                  <th className="pb-3 font-medium">Kepala Keluarga</th>
                  <th className="pb-3 font-medium">Kas Warga</th>
                  <th className="pb-3 font-medium">Kebersihan</th>
                  <th className="pb-3 font-medium">Total</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBills.map((bill) => {
                  const house = bill.house || mockHouses.find((h) => h.id === bill.house_id);
                  return (
                    <tr key={bill.id} className="hover:bg-muted/50">
                      <td className="py-3 font-semibold">
                        {isWarga ? formatPeriodMonth(bill.period_month) : house?.block_number}
                      </td>
                      <td className="py-3">{house?.head_of_family}</td>
                      <td className="py-3 text-muted-foreground">{formatCurrency(DUES_BREAKDOWN.kas_warga)}</td>
                      <td className="py-3 text-muted-foreground">{formatCurrency(DUES_BREAKDOWN.kebersihan)}</td>
                      <td className="py-3 font-semibold">{formatCurrency(bill.amount)}</td>
                      <td className="py-3">
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(bill.status))}>
                          {getStatusLabel(bill.status)}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-2">
                        {bill.status === "unpaid" && canEdit && (
                          <Button size="sm" variant="success" onClick={() => handleMarkPaid(bill.id)}>
                            Tandai Lunas
                          </Button>
                        )}
                        {bill.status === "paid" && (
                          <Button size="sm" variant="outline" onClick={() => handleSendWA(bill)}>
                            <Send className="w-3.5 h-3.5" />
                            Kuitansi WA
                          </Button>
                        )}
                      </td>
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
