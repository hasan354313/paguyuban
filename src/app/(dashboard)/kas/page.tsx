"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Wallet, TrendingUp, TrendingDown, Receipt, BookOpen, CheckCircle,
  Download, FileSpreadsheet, ArrowUpRight, ArrowDownRight, AlertTriangle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockCashTransactions } from "@/lib/mock-data";
import { type CashTransaction } from "@/lib/types";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";
import { CASH_CATEGORIES } from "@/lib/constants";

export default function KasOverviewPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission("kas", "create");
  const canApprove = hasPermission("kas", "approve");

  const [transactions, setTransactions] = useState<CashTransaction[]>([]);

  useEffect(() => {
    fetch("/api/kas/transaksi")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.transactions)) {
          setTransactions(data.transactions);
        } else {
          setTransactions(mockCashTransactions);
        }
      })
      .catch(() => {
        setTransactions(mockCashTransactions);
      });
  }, []);

  const totalPemasukan = transactions
    .filter((t) => t.type === "income" && t.status === "approved")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalPengeluaran = transactions
    .filter((t) => t.type === "expense" && t.status === "approved")
    .reduce((acc, t) => acc + t.amount, 0);

  const saldoKas = totalPemasukan - totalPengeluaran;
  const pendingExpenses = transactions.filter((t) => t.status === "pending");

  const getCategoryName = (catId: number) => {
    const all = [...CASH_CATEGORIES.income, ...CASH_CATEGORIES.expense];
    return all.find((c) => c.id === catId)?.name || "Lainnya";
  };

  const handleExport = (type: "PDF" | "Excel") => {
    alert(`Laporan Kas Bulanan berhasil di-export ke format ${type} (Simulasi Frontend).`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kas & Keuangan</h1>
          <p className="text-sm text-muted-foreground">Ringkasan saldo, iuran warga, dan buku kas umum</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport("PDF")}>
            <Download className="w-4 h-4" />
            Export PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport("Excel")}>
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </Button>
          {canCreate && (
            <Link href="/kas/transaksi">
              <Button size="sm">+ Catat Transaksi</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Pending Alert */}
      {pendingExpenses.length > 0 && canApprove && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 shrink-0" />
            <div>
              <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                Ada {pendingExpenses.length} pengajuan pengeluaran menunggu persetujuan
              </p>
              <p className="text-xs text-yellow-700 dark:text-yellow-300">
                Pengeluaran di atas Rp 500.000 memerlukan persetujuan Ketua/Wakil
              </p>
            </div>
          </div>
          <Link href="/kas/approval">
            <Button size="sm" variant="warning">Proses Approval</Button>
          </Link>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase">Saldo Kas Resmi</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(saldoKas)}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase">Total Pemasukan Tercatat</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totalPemasukan)}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase">Total Pengeluaran Disetujui</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrency(totalPengeluaran)}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <TrendingDown className="w-6 h-6 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/kas/iuran" className="block group">
          <Card className="h-full transition-colors group-hover:border-primary">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-2">
                <Receipt className="w-5 h-5 text-primary" />
              </div>
              <CardTitle className="text-base">Master Iuran Warga</CardTitle>
              <CardDescription>
                Pantau status lunas/belum bayar per rumah &amp; kirim kwitansi WhatsApp
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/kas/transaksi" className="block group">
          <Card className="h-full transition-colors group-hover:border-primary">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center mb-2">
                <BookOpen className="w-5 h-5 text-green-600" />
              </div>
              <CardTitle className="text-base">Buku Kas Umum</CardTitle>
              <CardDescription>
                Catatan pemasukan & pengeluaran lengkap dengan lampiran nota/struk
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/kas/approval" className="block group">
          <Card className="h-full transition-colors group-hover:border-primary">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center mb-2">
                <CheckCircle className="w-5 h-5 text-yellow-600" />
              </div>
              <CardTitle className="text-base">Persetujuan Pengeluaran</CardTitle>
              <CardDescription>
                {pendingExpenses.length} transaksi menunggu verifikasi Ketua / Wakil
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>

      {/* Recent Cash Ledger */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Mutasi Kas Terbaru</CardTitle>
            <CardDescription>Transaksi masuk dan keluar terakhir</CardDescription>
          </div>
          <Link href="/kas/transaksi">
            <Button variant="ghost" size="sm">Lihat Buku Kas →</Button>
          </Link>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {transactions.slice(0, 6).map((txn) => (
              <div key={txn.id} className="rounded-xl border border-border p-3.5 space-y-2 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{txn.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {getCategoryName(txn.category_id)} • {formatDate(txn.transaction_date)}
                    </p>
                  </div>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(txn.status))}>
                    {getStatusLabel(txn.status)}
                  </span>
                </div>
                <p className={cn("text-base font-bold tabular-nums inline-flex items-center gap-1", txn.type === "income" ? "text-green-600" : "text-red-600")}>
                  {txn.type === "income" ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                  {formatCurrency(txn.amount)}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Tanggal</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Kategori</th>
                  <th className="pb-3 px-2 font-medium">Keterangan</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Nominal</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transactions.slice(0, 6).map((txn) => (
                  <tr key={txn.id} className="hover:bg-muted/50">
                    <td className="py-3 px-2 whitespace-nowrap">{formatDate(txn.transaction_date)}</td>
                    <td className="py-3 px-2 whitespace-nowrap">{getCategoryName(txn.category_id)}</td>
                    <td className="py-3 px-2 max-w-xs truncate">{txn.description}</td>
                    <td className={cn("py-3 px-2 font-semibold whitespace-nowrap tabular-nums", txn.type === "income" ? "text-green-600" : "text-red-600")}>
                      <span className="inline-flex items-center gap-1">
                        {txn.type === "income" ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                        {formatCurrency(txn.amount)}
                      </span>
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", getStatusBadgeColor(txn.status))}>
                        {getStatusLabel(txn.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
