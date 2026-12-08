"use client";

import React, { useState, useEffect } from "react";
import { Plus, CheckCircle, XCircle, RotateCcw, AlertTriangle, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockInventoryLoans, mockInventoryItems, mockUsers } from "@/lib/mock-data";
import { type InventoryLoan, type InventoryItem } from "@/lib/types";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel, generateId } from "@/lib/utils";

export default function PeminjamanInventarisPage() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission("inventaris", "approve_loan");

  const [loans, setLoans] = useState<InventoryLoan[]>(mockInventoryLoans);
  const [items, setItems] = useState<InventoryItem[]>(mockInventoryItems);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
    setLoanDate(now.toLocaleDateString("en-CA"));
    setDueDate(due.toLocaleDateString("en-CA"));
    fetch("/api/inventaris/peminjaman")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.loans?.length) setLoans(data.loans);
        if (data?.items?.length) setItems(data.items);
      })
      .catch(() => {});
  }, []);

  const [itemId, setItemId] = useState(mockInventoryItems[0].id);
  const [qty, setQty] = useState("1");
  const [loanDate, setLoanDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const getItem = (id: string) => items.find((i) => i.id === id);
  const getUserName = (id: string) => mockUsers.find((u) => u.id === id)?.full_name || id;

  const selectedItem = getItem(itemId);
  const availableQty = selectedItem?.available_qty ?? 0;
  const requestedQty = parseInt(qty, 10) || 0;
  const isOutOfStock = availableQty <= 0;
  const isExceedingStock = !isOutOfStock && requestedQty > availableQty;
  const isStockInvalid = isOutOfStock || isExceedingStock || requestedQty <= 0;

  const stockWarningMessage = isOutOfStock
    ? `Stok "${selectedItem?.name || "barang"}" sedang kosong (0 tersedia). Pengajuan peminjaman tidak dapat dilakukan.`
    : isExceedingStock
    ? `Jumlah pinjam (${requestedQty} unit) melebihi stok yang tersedia (${availableQty} unit). Kurangi jumlah pinjam atau pilih aset lain.`
    : null;

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isStockInvalid) {
      setErrorMsg(stockWarningMessage || "Jumlah peminjaman tidak valid.");
      return;
    }

    try {
      const res = await fetch("/api/inventaris/peminjaman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: itemId,
          qty: requestedQty,
          loan_date: loanDate,
          due_date: dueDate,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.loan) {
          setLoans((prev) => [data.loan, ...prev]);
          setShowRequestForm(false);
          return;
        }
      } else if (res.status === 400) {
        const data = await res.json();
        setErrorMsg(data.error || "Stok tidak mencukupi.");
        return;
      }
    } catch {}

    const newLoan: InventoryLoan = {
      id: `loan-${generateId()}`,
      item_id: itemId,
      borrower_id: user?.id || "usr-8",
      qty: requestedQty,
      loan_date: loanDate,
      due_date: dueDate,
      returned_at: null,
      status: "requested",
      damage_fee: 0,
      handled_by: null,
    };
    setLoans((prev) => [newLoan, ...prev]);
    setShowRequestForm(false);
  };

  const [returningLoan, setReturningLoan] = useState<InventoryLoan | null>(null);
  const [returnFineAmount, setReturnFineAmount] = useState<string>("0");
  const [returnCondition, setReturnCondition] = useState<string>("Baik");
  const [returnFineNotes, setReturnFineNotes] = useState<string>("");

  const handleUpdateStatus = async (
    loanId: string,
    status: InventoryLoan["status"],
    damageFee = 0,
    damageFeeNotes = ""
  ) => {
    try {
      const res = await fetch("/api/inventaris/peminjaman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loan_id: loanId,
          status,
          damage_fee: damageFee,
          damage_fee_notes: damageFeeNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.loan) {
          setLoans((prev) => prev.map((l) => (l.id === loanId ? data.loan : l)));
          return;
        }
      }
    } catch {}

    setLoans((prev) =>
      prev.map((l) =>
        l.id === loanId
          ? {
              ...l,
              status,
              handled_by: user?.id || "usr-7",
              returned_at: status === "returned" ? new Date().toISOString() : l.returned_at,
              damage_fee: status === "returned" ? damageFee : l.damage_fee,
              damage_fee_status:
                status === "returned" ? (damageFee > 0 ? "unpaid" : "none") : l.damage_fee_status,
              damage_fee_notes:
                status === "returned" && damageFeeNotes ? damageFeeNotes : l.damage_fee_notes,
            }
          : l
      )
    );
  };

  const handleReturnWithCheck = (loan: InventoryLoan) => {
    setReturningLoan(loan);
    setReturnFineAmount("0");
    setReturnCondition("Baik");
    setReturnFineNotes("");
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningLoan) return;
    const fee = parseInt(returnFineAmount || "0", 10) || 0;
    const notes = returnFineNotes.trim();
    const conditionNote = notes ? `${returnCondition} - ${notes}` : returnCondition;
    await handleUpdateStatus(returningLoan.id, "returned", fee, conditionNote);
    setReturningLoan(null);
    if (fee > 0) {
      alert(
        `Barang dikembalikan dengan denda ${formatCurrency(fee)}. Tagihan denda muncul di Dashboard Warga peminjam dan menu Denda Peminjaman Bendahara.`
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sirkulasi Peminjaman</h1>
          <p className="text-sm text-muted-foreground">Pengajuan mandiri warga, persetujuan Seksi Inventaris, dan pengembalian</p>
        </div>
        <Button onClick={() => setShowRequestForm(!showRequestForm)}>
          <Plus className="w-4 h-4" />
          Ajukan Peminjaman
        </Button>
      </div>

      {/* Popup Modal Konfirmasi Pengembalian */}
      {returningLoan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setReturningLoan(null)}
        >
          <Card
            className="w-full max-w-lg shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4 border-b border-border">
              <div>
                <CardTitle className="text-base">
                  Konfirmasi Pengembalian: {getItem(returningLoan.item_id)?.name}
                </CardTitle>
                <CardDescription className="mt-1">
                  Peminjam: <strong>{getUserName(returningLoan.borrower_id)}</strong> ({returningLoan.qty} unit) • Isi denda, kondisi barang, dan catatan pengembalian.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setReturningLoan(null)}
                aria-label="Tutup popup"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleConfirmReturn} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      1. Denda (Rp, isi 0 jika aman)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={returnFineAmount}
                      onChange={(e) => setReturnFineAmount(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      2. Kondisi Barang
                    </label>
                    <select
                      required
                      className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      value={returnCondition}
                      onChange={(e) => setReturnCondition(e.target.value)}
                    >
                      <option value="Baik">Baik</option>
                      <option value="Kurang Baik">Kurang Baik</option>
                      <option value="Rusak">Rusak</option>
                      <option value="Hancur">Hancur</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    3. Catatan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Contoh: Barang lengkap / Terlambat 2 hari / Kaki kursi patah..."
                    value={returnFineNotes}
                    onChange={(e) => setReturnFineNotes(e.target.value)}
                    className="mt-1 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-border">
                  <Button type="button" variant="outline" onClick={() => setReturningLoan(null)}>
                    Batal
                  </Button>
                  <Button type="submit" variant="success">
                    Selesaikan Pengembalian
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {showRequestForm && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Form Pengajuan Peminjaman Aset</CardTitle>
            <CardDescription>Pengajuan akan diverifikasi oleh Seksi Inventaris</CardDescription>
          </CardHeader>
          <CardContent>
            {(stockWarningMessage || errorMsg) && (
              <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-200">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Tidak Dapat Mengajukan Peminjaman</p>
                  <p className="text-xs mt-0.5">{errorMsg || stockWarningMessage}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleRequestSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pilih Barang</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={itemId}
                  onChange={(e) => {
                    setItemId(e.target.value);
                    setErrorMsg(null);
                  }}
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.available_qty > 0 ? `Tersedia: ${item.available_qty}` : "Stok Kosong"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Jumlah Pinjam (Maks: {availableQty})
                </label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={qty}
                  onChange={(e) => {
                    setQty(e.target.value);
                    setErrorMsg(null);
                  }}
                  className={cn("mt-1", isStockInvalid && "border-red-500 focus-visible:ring-red-500")}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Tanggal Pinjam</label>
                <Input type="date" required value={loanDate} onChange={(e) => setLoanDate(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Estimasi Kembali</label>
                <Input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1" />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowRequestForm(false)}>Batal</Button>
                <Button type="submit" disabled={isStockInvalid}>Kirim Pengajuan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Peminjaman Aset</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {loans.map((loan) => {
              const item = getItem(loan.item_id);
              const rawCond = loan.damage_fee_notes || (loan.damage_fee > 0 ? "Rusak" : "Baik");
              const [condPart, ...restNotes] = rawCond.split(" - ");
              const extraNote = restNotes.join(" - ");
              const lowerCond = condPart.toLowerCase();
              const condBadgeStyle =
                lowerCond.includes("hancur") || lowerCond.includes("rusak")
                  ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"
                  : lowerCond.includes("kurang") || loan.damage_fee > 0
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                  : "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200";

              return (
                <div key={loan.id} className="rounded-xl border border-border p-3.5 space-y-2.5 bg-background">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {item?.name || loan.item_id} ({loan.qty} unit)
                      </p>
                      <p className="text-xs text-muted-foreground">{getUserName(loan.borrower_id)}</p>
                    </div>
                    <span className={cn("text-[11px] px-2.5 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(loan.status))}>
                      {getStatusLabel(loan.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-border/60">
                    <div>
                      <p className="text-muted-foreground">Tgl Pinjam - Kembali</p>
                      <p className="font-medium">{formatDate(loan.loan_date)} - {formatDate(loan.due_date)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Tgl Dikembalikan</p>
                      <p className="font-medium">
                        {loan.returned_at
                          ? formatDate(loan.returned_at)
                          : loan.status === "returned"
                          ? "Sudah kembali"
                          : "-"}
                      </p>
                    </div>
                  </div>

                  {(loan.status === "returned" || loan.damage_fee > 0) && (
                    <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-border/60">
                      <div className="min-w-0">
                        {loan.status === "returned" && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={cn("inline-block px-2 py-0.5 rounded-full font-medium", condBadgeStyle)}>
                              {condPart}
                            </span>
                            {extraNote && <span className="text-muted-foreground truncate">{extraNote}</span>}
                          </div>
                        )}
                      </div>
                      {loan.damage_fee > 0 && (
                        <span className="text-red-600 font-bold shrink-0">Denda: {formatCurrency(loan.damage_fee)}</span>
                      )}
                    </div>
                  )}

                  {canApprove && (loan.status === "requested" || loan.status === "approved" || loan.status === "borrowed") && (
                    <div className="flex gap-2 pt-1">
                      {loan.status === "requested" && (
                        <>
                          <Button size="sm" variant="success" className="flex-1" onClick={() => handleUpdateStatus(loan.id, "borrowed")}>
                            <CheckCircle className="w-3.5 h-3.5" /> Setujui
                          </Button>
                          <Button size="sm" variant="destructive" className="flex-1" onClick={() => handleUpdateStatus(loan.id, "rejected")}>
                            <XCircle className="w-3.5 h-3.5" /> Tolak
                          </Button>
                        </>
                      )}
                      {(loan.status === "approved" || loan.status === "borrowed") && (
                        <Button size="sm" variant="outline" className="w-full" onClick={() => handleReturnWithCheck(loan)}>
                          <RotateCcw className="w-3.5 h-3.5" /> Selesai / Kembali
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tablet & Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Aset</th>
                  <th className="pb-3 font-medium">Peminjam</th>
                  <th className="pb-3 font-medium">Qty</th>
                  <th className="pb-3 font-medium">Tgl Pinjam - Kembali</th>
                  <th className="pb-3 font-medium">Tgl Dikembalikan</th>
                  <th className="pb-3 font-medium">Kondisi Barang</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Denda</th>
                  {canApprove && <th className="pb-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loans.map((loan) => {
                  const item = getItem(loan.item_id);
                  return (
                    <tr key={loan.id} className="hover:bg-muted/50">
                      <td className="py-3 font-medium">{item?.name || loan.item_id}</td>
                      <td className="py-3">{getUserName(loan.borrower_id)}</td>
                      <td className="py-3">{loan.qty}</td>
                      <td className="py-3 whitespace-nowrap">
                        {formatDate(loan.loan_date)} - {formatDate(loan.due_date)}
                      </td>
                      <td className="py-3 whitespace-nowrap text-muted-foreground">
                        {loan.returned_at
                          ? formatDate(loan.returned_at)
                          : loan.status === "returned"
                          ? "Sudah kembali"
                          : "-"}
                      </td>
                      <td className="py-3 max-w-[220px]">
                        {loan.status === "returned" ? (
                          (() => {
                            const raw = loan.damage_fee_notes || (loan.damage_fee > 0 ? "Rusak" : "Baik");
                            const [condPart, ...restNotes] = raw.split(" - ");
                            const extraNote = restNotes.join(" - ");
                            const lower = condPart.toLowerCase();
                            const badgeStyle =
                              lower.includes("hancur") || lower.includes("rusak")
                                ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"
                                : lower.includes("kurang") || loan.damage_fee > 0
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                                : "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200";
                            return (
                              <div className="space-y-0.5">
                                <span className={cn("inline-block text-xs px-2 py-0.5 rounded-full font-medium", badgeStyle)}>
                                  {condPart}
                                </span>
                                {extraNote && (
                                  <p className="text-[11px] text-muted-foreground truncate" title={extraNote}>
                                    {extraNote}
                                  </p>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(loan.status))}>
                          {getStatusLabel(loan.status)}
                        </span>
                      </td>
                      <td className="py-3">
                        {loan.damage_fee > 0 ? (
                          <span className="text-red-600 font-semibold">{formatCurrency(loan.damage_fee)}</span>
                        ) : (
                          "-"
                        )}
                      </td>
                      {canApprove && (
                        <td className="py-3 text-right space-x-1 whitespace-nowrap">
                          {loan.status === "requested" && (
                            <>
                              <Button size="sm" variant="success" onClick={() => handleUpdateStatus(loan.id, "borrowed")}>
                                <CheckCircle className="w-3.5 h-3.5" /> Setujui
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleUpdateStatus(loan.id, "rejected")}>
                                <XCircle className="w-3.5 h-3.5" /> Tolak
                              </Button>
                            </>
                          )}
                          {(loan.status === "approved" || loan.status === "borrowed") && (
                            <Button size="sm" variant="outline" onClick={() => handleReturnWithCheck(loan)}>
                              <RotateCcw className="w-3.5 h-3.5" /> Selesai / Kembali
                            </Button>
                          )}
                        </td>
                      )}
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
