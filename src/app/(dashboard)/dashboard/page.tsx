"use client";

import React, { useState, useEffect } from "react";
import {
  Wallet, TrendingUp, TrendingDown, QrCode, Package, Users,
  Receipt, AlertTriangle, ArrowUpRight, ArrowDownRight, CheckCircle2, XCircle, Clock,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockDashboardSummary, mockChartData, mockCashTransactions, mockAnnouncements, mockNotifications, mockPatrolAttendances, mockUsers, mockDuesBills, mockHouses, mockInventoryLoans, mockInventoryItems } from "@/lib/mock-data";
import { type InventoryLoan } from "@/lib/types";
import { DUES_BREAKDOWN } from "@/lib/constants";
import { formatCurrency, formatDate, formatDateTime, formatPeriodMonth, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";
import Link from "next/link";

const COLORS = ["#2563eb", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#ec4899"];

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(mockDashboardSummary);
  const [chartData, setChartData] = useState(mockChartData);
  const [recentTransactions, setRecentTransactions] = useState(mockCashTransactions.slice(0, 5));
  const [announcements, setAnnouncements] = useState(mockAnnouncements);
  const [attendances, setAttendances] = useState(mockPatrolAttendances);
  const [usersList, setUsersList] = useState(mockUsers);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [apiUnpaidBills, setApiUnpaidBills] = useState<typeof mockDuesBills | null>(null);
  const [apiUnpaidFines, setApiUnpaidFines] = useState<InventoryLoan[] | null>(null);
  const [apiMyOverdueLoans, setApiMyOverdueLoans] = useState<InventoryLoan[] | null>(null);
  const [apiOverdueLoans, setApiOverdueLoans] = useState<InventoryLoan[] | null>(null);
  const [todayStr, setTodayStr] = useState<string | null>(null);
  const [chartYear, setChartYear] = useState<number | null>(null);

  useEffect(() => {
    const localNow = new Date();
    setTodayStr(localNow.toLocaleDateString("en-CA"));
    setChartYear(localNow.getFullYear());
    fetch("/api/dashboard", {
      headers: user?.id ? { "x-user-id": user.id } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.summary) return;
        setSummary(data.summary);
        if (typeof data.chartYear === "number") setChartYear(data.chartYear);
        if (data.chartData) setChartData(data.chartData);
        if (data.recentTransactions) setRecentTransactions(data.recentTransactions);
        if (data.announcements) setAnnouncements(data.announcements);
        if (data.attendances) setAttendances(data.attendances);
        if (data.users) setUsersList(data.users);
        if (typeof data.summary.pending_approvals === "number") {
          setPendingApprovalsCount(data.summary.pending_approvals);
        }
        if (data.myUnpaidBills) setApiUnpaidBills(data.myUnpaidBills);
        if (data.myUnpaidFines) setApiUnpaidFines(data.myUnpaidFines);
        if (Array.isArray(data.myOverdueLoans)) setApiMyOverdueLoans(data.myOverdueLoans);
        if (Array.isArray(data.overdueLoans)) setApiOverdueLoans(data.overdueLoans);
      })
      .catch(() => {});
  }, [user?.id, user?.role]);

  const iuranPieData = [
    { name: "Lunas", value: summary.iuran_lunas_bulan_ini },
    { name: "Belum Bayar", value: summary.iuran_belum_bulan_ini },
  ];

  const isWarga = user?.role === "warga";
  const myHouse = user?.house || mockHouses.find((h) => h.id === user?.house_id);
  const myUnpaidBills = isWarga
    ? apiUnpaidBills ?? mockDuesBills.filter((b) => b.house_id === user?.house_id && b.status === "unpaid")
    : [];
  const myTotalDue = myUnpaidBills.reduce((sum, b) => sum + b.amount, 0);
  const myCleanlinessSubscribed = myHouse?.cleanliness_subscribed !== false;
  const myMonthlyDues = myCleanlinessSubscribed ? DUES_BREAKDOWN.total : DUES_BREAKDOWN.kas_warga;

  const myUnpaidFines = isWarga
    ? apiUnpaidFines ??
      mockInventoryLoans.filter(
        (l) => l.borrower_id === user?.id && l.damage_fee > 0 && l.damage_fee_status !== "paid"
      )
    : [];
  const myTotalFines = myUnpaidFines.reduce((sum, f) => sum + f.damage_fee, 0);

  const canMonitorOverdue = Boolean(
    user && ["ketua", "wakil", "inventaris"].includes(user.role)
  );
  const fallbackOverdueLoans = todayStr
    ? mockInventoryLoans.filter(
        (l) => (l.status === "approved" || l.status === "borrowed") && l.due_date < todayStr
      )
    : [];
  const myOverdueLoans = user
    ? apiMyOverdueLoans ?? fallbackOverdueLoans.filter((l) => l.borrower_id === user.id)
    : [];
  const overdueLoans = canMonitorOverdue
    ? apiOverdueLoans ?? fallbackOverdueLoans
    : [];

  const getOverdueDays = (dueDate: string) => {
    if (!todayStr) return 1;
    const diff = new Date(todayStr).getTime() - new Date(dueDate).getTime();
    return Math.max(1, Math.floor(diff / 86_400_000));
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Ringkasan real-time Paguyuban Perumahan Bukit Tentrem</p>
      </div>

      {/* Kewajiban Iuran Warga (Khusus Dashboard Warga) */}
      {isWarga && (
        <Card className={cn("border-2", myUnpaidBills.length > 0 ? "border-red-300 dark:border-red-900 bg-red-50/40 dark:bg-red-950/20" : "border-green-300 dark:border-green-900 bg-green-50/40 dark:bg-green-950/20")}>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", myUnpaidBills.length > 0 ? "bg-red-100 dark:bg-red-900/40" : "bg-green-100 dark:bg-green-900/40")}>
                  <Receipt className={cn("w-5 h-5", myUnpaidBills.length > 0 ? "text-red-600" : "text-green-600")} />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Kewajiban Iuran Rumah Blok {myHouse?.block_number || "-"}
                  </CardTitle>
                  <CardDescription>
                    Iuran bulanan: {formatCurrency(myMonthlyDues)} ({formatCurrency(DUES_BREAKDOWN.kas_warga)} Kas Wajib{myCleanlinessSubscribed ? ` + ${formatCurrency(DUES_BREAKDOWN.kebersihan)} Langganan Kebersihan` : ", Tanpa Langganan Kebersihan"})
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-left sm:text-right">
                  <p className="text-xs text-muted-foreground">Total Kewajiban</p>
                  <p className={cn("text-2xl font-bold", myUnpaidBills.length > 0 ? "text-red-600" : "text-green-600")}>
                    {formatCurrency(myTotalDue)}
                  </p>
                </div>
                <Link href="/kas/iuran">
                  <Button size="sm" variant={myUnpaidBills.length > 0 ? "destructive" : "outline"}>
                    Detail Iuran →
                  </Button>
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {myUnpaidBills.length === 0 ? (
              <p className="text-sm text-green-700 dark:text-green-300 font-medium">
                Tidak ada tunggakan. Semua kewajiban iuran rumah Anda sudah lunas.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {myUnpaidBills.map((bill) => (
                  <div key={bill.id} className="flex items-center justify-between rounded-lg border border-red-200 dark:border-red-800 bg-background p-3">
                    <div>
                      <p className="text-sm font-semibold">{formatPeriodMonth(bill.period_month)}</p>
                      <p className="text-xs text-muted-foreground">
                        Kas {formatCurrency(DUES_BREAKDOWN.kas_warga)} + Kebersihan {formatCurrency(DUES_BREAKDOWN.kebersihan)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-red-600">{formatCurrency(bill.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tagihan Denda Peminjaman Inventaris (Khusus Dashboard Warga) */}
      {isWarga && myUnpaidFines.length > 0 && (
        <Card className="border-2 border-orange-300 dark:border-orange-800 bg-orange-50/40 dark:bg-orange-950/20">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Tagihan Denda Pengembalian Inventaris ({myUnpaidFines.length})
                  </CardTitle>
                  <CardDescription>
                    Harap selesaikan pembayaran denda ke Bendahara agar otomatis tercatat di kas
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-left sm:text-right">
                  <p className="text-xs text-muted-foreground">Total Denda</p>
                  <p className="text-2xl font-bold text-orange-600">{formatCurrency(myTotalFines)}</p>
                </div>
                <Link href="/inventaris/peminjaman">
                  <Button size="sm" variant="warning">Lihat Peminjaman →</Button>
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {myUnpaidFines.map((fine) => {
                const itemName =
                  fine.item?.name ||
                  mockInventoryItems.find((i) => i.id === fine.item_id)?.name ||
                  fine.item_id;
                return (
                  <div
                    key={fine.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-orange-200 dark:border-orange-800 bg-background p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {itemName} ({fine.qty} unit)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {fine.damage_fee_notes || "Denda kerusakan / keterlambatan pengembalian"} • Jatuh tempo {formatDate(fine.due_date)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-orange-600">{formatCurrency(fine.damage_fee)}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert Masa Pinjam Inventaris Habis (Untuk Peminjam: Warga maupun Pengurus) */}
      {myOverdueLoans.length > 0 && (
        <Card className="border-2 border-red-400 dark:border-red-800 bg-red-50/50 dark:bg-red-950/25">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <CardTitle className="text-base text-red-900 dark:text-red-100">
                    Peringatan: Masa Pinjam Inventaris Sudah Habis ({myOverdueLoans.length})
                  </CardTitle>
                  <CardDescription className="text-red-800/80 dark:text-red-200/80">
                    Batas waktu peminjaman barang Anda telah berakhir. Harap segera kembalikan ke Seksi Inventaris.
                  </CardDescription>
                </div>
              </div>
              <Link href="/inventaris/peminjaman">
                <Button size="sm" variant="destructive">
                  Lihat Peminjaman →
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {myOverdueLoans.map((loan) => {
                const itemName =
                  loan.item?.name ||
                  mockInventoryItems.find((i) => i.id === loan.item_id)?.name ||
                  loan.item_id;
                const overdueDays = getOverdueDays(loan.due_date);
                return (
                  <div
                    key={loan.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-red-200 dark:border-red-800 bg-background p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {itemName} ({loan.qty} unit)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Masa pinjam: {formatDate(loan.loan_date)} - {formatDate(loan.due_date)} • Status:{" "}
                        <span className="font-medium text-foreground">{getStatusLabel(loan.status)}</span>
                      </p>
                    </div>
                    <Badge variant="destructive" className="w-fit shrink-0">
                      Terlambat {overdueDays} hari
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert Monitoring Keterlambatan Inventaris (Khusus Seksi Inventaris, Ketua, Wakil Ketua) */}
      {canMonitorOverdue && overdueLoans.length > 0 && (
        <Card className="border-2 border-amber-400 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-base text-amber-950 dark:text-amber-100">
                    Pemberitahuan Inventaris Melewati Batas Pinjam ({overdueLoans.length})
                  </CardTitle>
                  <CardDescription>
                    Diketahui oleh Ketua, Wakil Ketua &amp; Bagian Inventaris • Segera tindak lanjuti pengembalian barang
                  </CardDescription>
                </div>
              </div>
              <Link href="/inventaris/peminjaman">
                <Button size="sm" variant="warning">
                  Kelola Peminjaman →
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {overdueLoans.map((loan) => {
                const itemName =
                  loan.item?.name ||
                  mockInventoryItems.find((i) => i.id === loan.item_id)?.name ||
                  loan.item_id;
                const borrower =
                  loan.borrower || mockUsers.find((u) => u.id === loan.borrower_id);
                const borrowerHouse =
                  borrower?.house || mockHouses.find((h) => h.id === borrower?.house_id);
                const overdueDays = getOverdueDays(loan.due_date);
                const waMsg = encodeURIComponent(
                  `Halo ${borrower?.full_name || "Warga"}, masa pinjam inventaris "${itemName}" (${loan.qty} unit) telah berakhir pada ${formatDate(loan.due_date)} (terlambat ${overdueDays} hari). Mohon segera dikembalikan ke Seksi Inventaris Paguyuban Perumahan Bukit Tentrem.`
                );
                return (
                  <div
                    key={loan.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-background p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {itemName} ({loan.qty} unit) —{" "}
                        <span className="text-primary">
                          {borrower?.full_name || loan.borrower_id}
                          {borrowerHouse?.block_number ? ` (Blok ${borrowerHouse.block_number})` : ""}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Batas kembali: {formatDate(loan.due_date)} • Status: {getStatusLabel(loan.status)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="destructive">Terlambat {overdueDays} hari</Badge>
                      {borrower?.phone_wa && (
                        <a
                          href={`https://wa.me/${borrower.phone_wa.replace(/^0/, "62")}?text=${waMsg}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button size="sm" variant="outline">
                            Ingatkan WA
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert: Pending Approvals */}
      {pendingApprovalsCount > 0 && user?.role === "ketua" && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
              {pendingApprovalsCount} pengeluaran menunggu persetujuan Anda
            </p>
            <Link href="/kas/approval" className="text-xs text-yellow-600 hover:underline mt-1 inline-block">
              Lihat & proses sekarang →
            </Link>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Saldo Kas</p>
                <p className="text-2xl font-bold text-foreground mt-1">{formatCurrency(summary.total_saldo)}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Pemasukan Bulan Ini</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(summary.pemasukan_bulan_ini)}</p>
                <div className="flex items-center gap-1 mt-1">
                  <ArrowUpRight className="w-3 h-3 text-green-500" />
                  <span className="text-xs text-green-500">+5.2%</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Pengeluaran Bulan Ini</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrency(summary.pengeluaran_bulan_ini)}</p>
                <div className="flex items-center gap-1 mt-1">
                  <ArrowDownRight className="w-3 h-3 text-red-500" />
                  <span className="text-xs text-red-500">-18.5%</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <TrendingDown className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Jimpitan Minggu Ini</p>
                <p className="text-2xl font-bold text-purple-600 mt-1">{formatCurrency(summary.jimpitan_minggu_ini)}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <QrCode className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="w-5 h-5 text-muted-foreground mx-auto" />
            <p className="text-xl font-bold mt-1">{summary.warga_aktif}</p>
            <p className="text-xs text-muted-foreground">Warga Aktif</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Package className="w-5 h-5 text-muted-foreground mx-auto" />
            <p className="text-xl font-bold mt-1">{summary.aset_dipinjam}</p>
            <p className="text-xs text-muted-foreground">Aset Dipinjam</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="w-5 h-5 text-green-500 mx-auto" />
            <p className="text-xl font-bold mt-1">{summary.iuran_lunas_bulan_ini}</p>
            <p className="text-xs text-muted-foreground">Iuran Lunas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <XCircle className="w-5 h-5 text-red-500 mx-auto" />
            <p className="text-xl font-bold mt-1">{summary.iuran_belum_bulan_ini}</p>
            <p className="text-xs text-muted-foreground">Belum Bayar</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart - Arus Kas */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Grafik Arus Kas {chartYear ?? ""}
            </CardTitle>
            <CardDescription>Perbandingan pemasukan vs pengeluaran bulanan</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "8px", fontSize: "12px" }}
                    formatter={(value) => formatCurrency(Number(value ?? 0))}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="pemasukan" name="Pemasukan" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Pie Chart - Iuran */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status Iuran Bulan Ini</CardTitle>
            <CardDescription>Dari {summary.total_rumah} rumah</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={iuranPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    <Cell fill="#10b981" />
                    <Cell fill="#ef4444" />
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: "12px", borderRadius: "8px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-green-500" />
                <span className="text-xs text-muted-foreground">Lunas ({summary.iuran_lunas_bulan_ini})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-xs text-muted-foreground">Belum ({summary.iuran_belum_bulan_ini})</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Transaksi Terakhir</CardTitle>
              <CardDescription>5 transaksi terbaru</CardDescription>
            </div>
            <Link href="/kas/transaksi">
              <Button variant="ghost" size="sm" className="text-xs">Lihat Semua</Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentTransactions.map((txn) => (
                <div key={txn.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center",
                      txn.type === "income" ? "bg-green-100 dark:bg-green-900/30" : "bg-red-100 dark:bg-red-900/30"
                    )}>
                      {txn.type === "income" ? (
                        <ArrowUpRight className="w-4 h-4 text-green-600" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4 text-red-600" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium line-clamp-1">{txn.description}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(txn.transaction_date)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-sm font-semibold", txn.type === "income" ? "text-green-600" : "text-red-600")}>
                      {txn.type === "income" ? "+" : "-"}{formatCurrency(txn.amount)}
                    </p>
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", getStatusBadgeColor(txn.status))}>
                      {getStatusLabel(txn.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Announcements */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Pengumuman Terbaru</CardTitle>
              <CardDescription>Informasi untuk warga</CardDescription>
            </div>
            <Link href="/pengumuman">
              <Button variant="ghost" size="sm" className="text-xs">Lihat Semua</Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {announcements.map((ann) => (
                <div key={ann.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                  <h4 className="text-sm font-semibold">{ann.title}</h4>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{ann.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-2">{formatDateTime(ann.published_at)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Hasil Presensi Ronda (Semua Hak Akses) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Hasil Presensi Ronda</CardTitle>
              <CardDescription>Kehadiran petugas ronda malam terakhir</CardDescription>
            </div>
            <Link href="/jimpitan/absensi">
              <Button variant="ghost" size="sm" className="text-xs">Lihat Semua</Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {attendances.slice(0, 5).map((att) => {
                const u = usersList.find((usr) => usr.id === att.user_id);
                const statusBadge =
                  att.status === "hadir"
                    ? "bg-green-100 text-green-800"
                    : att.status === "izin"
                    ? "bg-yellow-100 text-yellow-800"
                    : "bg-red-100 text-red-800";
                return (
                  <div key={att.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium">{u?.full_name || att.user_id}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(att.patrol_date)} {att.check_in_time ? `• ${att.check_in_time}` : ""}
                      </p>
                    </div>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", statusBadge)}>
                      {att.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
