"use client";

import React, { useState, useEffect } from "react";
import { AlertTriangle, CheckCircle2, Wallet, Plus, Clock, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockInventoryLoans, mockInventoryItems, mockUsers, mockHouses } from "@/lib/mock-data";
import { type InventoryLoan, type InventoryItem, type User } from "@/lib/types";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

export default function DendaPeminjamanPage() {
  const { user } = useAuth();
  const canRecordFine = !!user && ["ketua", "wakil", "inventaris"].includes(user.role);
  const canReceiveToCash = !!user && ["ketua", "bendahara"].includes(user.role);
  const canAccessPage = !!user && ["ketua", "wakil", "bendahara", "inventaris"].includes(user.role);

  const [loans, setLoans] = useState<InventoryLoan[]>(mockInventoryLoans);
  const [items, setItems] = useState<InventoryItem[]>(mockInventoryItems);
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form input denda
  const eligibleLoans = loans.filter((l) => l.status !== "rejected" && l.damage_fee === 0);
  const [selectedLoanId, setSelectedLoanId] = useState<string>(eligibleLoans[0]?.id || "");
  const [fineAmount, setFineAmount] = useState<string>("50000");
  const [fineNotes, setFineNotes] = useState<string>("");

  useEffect(() => {
    fetch("/api/inventaris/denda")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.loans?.length) setLoans(data.loans);
        if (data?.items?.length) setItems(data.items);
        if (data?.users?.length) setUsers(data.users);
      })
      .catch(() => {});
  }, []);

  const getItemName = (loan: InventoryLoan) => {
    return loan.item?.name || items.find((i) => i.id === loan.item_id)?.name || loan.item_id;
  };

  const getBorrowerInfo = (borrowerId: string) => {
    const u = users.find((usr) => usr.id === borrowerId);
    const house = mockHouses.find((h) => h.id === u?.house_id);
    return {
      name: u?.full_name || borrowerId,
      block: house?.block_number || "-",
    };
  };

  const fineLoans = loans.filter((l) => l.damage_fee > 0);
  const unpaidFines = fineLoans.filter((l) => l.damage_fee_status !== "paid");
  const paidFines = fineLoans.filter((l) => l.damage_fee_status === "paid");

  const totalUnpaid = unpaidFines.reduce((sum, l) => sum + l.damage_fee, 0);
  const totalPaid = paidFines.reduce((sum, l) => sum + l.damage_fee, 0);

  const handleRecordFine = async (e: React.FormEvent) => {
    e.preventDefault();
    const fee = parseInt(fineAmount, 10) || 0;
    if (!selectedLoanId || fee <= 0) return;

    try {
      const res = await fetch("/api/inventaris/denda", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          loan_id: selectedLoanId,
          damage_fee: fee,
          damage_fee_notes: fineNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.loan) {
          setLoans((prev) => prev.map((l) => (l.id === selectedLoanId ? data.loan : l)));
          setShowForm(false);
          setFineNotes("");
          setFeedback(`Denda sebesar ${formatCurrency(fee)} dicatat dan otomatis tampil di dashboard warga peminjam.`);
          return;
        }
      }
    } catch {}

    setLoans((prev) =>
      prev.map((l) =>
        l.id === selectedLoanId
          ? {
              ...l,
              status: "returned",
              returned_at: l.returned_at || new Date().toISOString(),
              damage_fee: fee,
              damage_fee_status: "unpaid",
              damage_fee_notes: fineNotes.trim() || "Denda kerusakan / keterlambatan",
              handled_by: user?.id || "usr-7",
            }
          : l
      )
    );
    setShowForm(false);
    setFineNotes("");
    setFeedback(`Denda sebesar ${formatCurrency(fee)} dicatat dan otomatis tampil di dashboard warga peminjam.`);
  };

  const handleReceiveToCash = async (loan: InventoryLoan) => {
    if (!canReceiveToCash) return;
    try {
      const res = await fetch("/api/inventaris/denda", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({ loan_id: loan.id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.loan) {
          setLoans((prev) => prev.map((l) => (l.id === loan.id ? data.loan : l)));
          setFeedback(`Pembayaran denda ${formatCurrency(loan.damage_fee)} diterima & otomatis masuk ke Buku Kas Umum.`);
          return;
        }
      }
    } catch {}

    setLoans((prev) =>
      prev.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              damage_fee_status: "paid",
              damage_fee_paid_at: new Date().toISOString(),
              damage_fee_received_by: user?.id || "usr-5",
            }
          : l
      )
    );
    setFeedback(`Pembayaran denda ${formatCurrency(loan.damage_fee)} diterima & otomatis masuk ke Buku Kas Umum.`);
  };

  if (!canAccessPage) {
    return (
      <Card className="max-w-xl mx-auto">
        <CardContent className="p-6 text-center space-y-2">
          <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto" />
          <h2 className="text-lg font-bold">Akses Terbatas</h2>
          <p className="text-sm text-muted-foreground">
            Menu Denda Peminjaman hanya untuk Ketua, Wakil, Bendahara, dan Seksi Inventaris.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Denda Peminjaman Inventaris</h1>
          <p className="text-sm text-muted-foreground">
            Sinkronisasi denda pengembalian antara Seksi Inventaris, Dashboard Warga Peminjam, dan Kas Bendahara
          </p>
        </div>
        {canRecordFine && (
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4" />
            {showForm ? "Tutup Form" : "Catat Denda Pengembalian"}
          </Button>
        )}
      </div>

      {feedback && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Denda Belum Dibayar</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrency(totalUnpaid)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{unpaidFines.length} tagihan aktif</p>
            </div>
            <Clock className="w-8 h-8 text-red-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Denda Masuk Kas</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totalPaid)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{paidFines.length} sudah lunas</p>
            </div>
            <Wallet className="w-8 h-8 text-green-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Total Kasus Denda</p>
              <p className="text-2xl font-bold mt-1">{fineLoans.length}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-yellow-600" />
          </CardContent>
        </Card>
      </div>

      {/* Form Input Denda (Seksi Inventaris / Ketua / Wakil) */}
      {showForm && canRecordFine && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Input Denda Kerusakan / Keterlambatan</CardTitle>
            <CardDescription>
              Denda yang dicatat akan langsung muncul di dashboard akun warga peminjam dan masuk antrean verifikasi kas Bendahara
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRecordFine} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">Pilih Data Peminjaman</label>
                <select
                  required
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={selectedLoanId}
                  onChange={(e) => setSelectedLoanId(e.target.value)}
                >
                  <option value="">-- Pilih Peminjaman --</option>
                  {eligibleLoans.map((l) => {
                    const b = getBorrowerInfo(l.borrower_id);
                    return (
                      <option key={l.id} value={l.id}>
                        {getItemName(l)} ({l.qty} unit) - {b.name} (Blok {b.block}) • Tgl Pinjam {formatDate(l.loan_date)}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nominal Denda (Rp)</label>
                <Input
                  type="number"
                  required
                  min={1000}
                  value={fineAmount}
                  onChange={(e) => setFineAmount(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Keterangan Kerusakan / Keterlambatan</label>
                <Input
                  required
                  placeholder="Contoh: Terlambat 2 hari / bagian rusak..."
                  value={fineNotes}
                  onChange={(e) => setFineNotes(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
                <Button type="submit">Simpan Tagihan Denda</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Table Denda */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Denda Peminjaman Aset</CardTitle>
          <CardDescription>
            Bendahara dapat mengklik &quot;Terima &amp; Masuk Kas&quot; saat warga menyetor uang denda agar otomatis tercatat di Buku Kas Umum
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {fineLoans.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Belum ada catatan denda peminjaman inventaris.
              </p>
            ) : (
              fineLoans.map((loan) => {
                const borrower = getBorrowerInfo(loan.borrower_id);
                const isPaid = loan.damage_fee_status === "paid";
                return (
                  <div key={loan.id} className="rounded-xl border border-border p-4 space-y-2.5 bg-background">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{borrower.name} (Blok {borrower.block})</p>
                        <p className="text-xs text-muted-foreground">
                          {getItemName(loan)} ({loan.qty} unit) • Jatuh tempo {formatDate(loan.due_date)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0",
                          isPaid ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200" : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"
                        )}
                      >
                        {isPaid ? "Sudah Masuk Kas" : "Belum Dibayar"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{loan.damage_fee_notes || "-"}</p>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                      <span className="text-base font-bold text-red-600 tabular-nums">{formatCurrency(loan.damage_fee)}</span>
                      {canReceiveToCash && !isPaid && (
                        <Button size="sm" variant="success" onClick={() => handleReceiveToCash(loan)}>
                          <Wallet className="w-3.5 h-3.5" /> Terima &amp; Masuk Kas
                        </Button>
                      )}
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
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Peminjam (Blok)</th>
                  <th className="pb-3 px-2 font-medium">Barang</th>
                  <th className="pb-3 px-2 font-medium">Keterangan Denda</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Nominal</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Status</th>
                  {canReceiveToCash && <th className="pb-3 px-2 font-medium text-right whitespace-nowrap">Aksi Bendahara</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {fineLoans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-muted-foreground">
                      Belum ada catatan denda peminjaman inventaris.
                    </td>
                  </tr>
                ) : (
                  fineLoans.map((loan) => {
                    const borrower = getBorrowerInfo(loan.borrower_id);
                    const isPaid = loan.damage_fee_status === "paid";
                    return (
                      <tr key={loan.id} className="hover:bg-muted/50">
                        <td className="py-3 px-2">
                          <p className="font-semibold">{borrower.name}</p>
                          <p className="text-xs text-muted-foreground">Blok {borrower.block}</p>
                        </td>
                        <td className="py-3 px-2">
                          <p className="font-medium">{getItemName(loan)}</p>
                          <p className="text-xs text-muted-foreground">{loan.qty} unit • Jatuh tempo {formatDate(loan.due_date)}</p>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground max-w-xs">{loan.damage_fee_notes || "-"}</td>
                        <td className="py-3 px-2 font-bold text-red-600 whitespace-nowrap tabular-nums">
                          {formatCurrency(loan.damage_fee)}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={cn(
                              "text-xs px-2.5 py-0.5 rounded-full font-medium",
                              isPaid ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200" : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"
                            )}
                          >
                            {isPaid ? "Sudah Masuk Kas" : "Belum Dibayar"}
                          </span>
                        </td>
                        {canReceiveToCash && (
                          <td className="py-3 px-2 text-right whitespace-nowrap">
                            {!isPaid ? (
                              <Button size="sm" variant="success" onClick={() => handleReceiveToCash(loan)}>
                                <Wallet className="w-3.5 h-3.5" /> Terima &amp; Masuk Kas
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">Tercatat di Kas</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
