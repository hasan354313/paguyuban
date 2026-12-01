"use client";

import React, { useState, useEffect } from "react";
import { Plus, CheckCircle, XCircle, RotateCcw, AlertTriangle } from "lucide-react";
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
  const [loanDate, setLoanDate] = useState("2024-11-25");
  const [dueDate, setDueDate] = useState("2024-11-27");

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
    setReturnFineNotes("");
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningLoan) return;
    const fee = parseInt(returnFineAmount, 10) || 0;
    await handleUpdateStatus(returningLoan.id, "returned", fee, returnFineNotes);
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

      {returningLoan && (
        <Card className="border-orange-400 bg-orange-50/30 dark:bg-orange-950/20">
          <CardHeader>
            <CardTitle className="text-base">
              Konfirmasi Pengembalian: {getItem(returningLoan.item_id)?.name} ({getUserName(returningLoan.borrower_id)})
            </CardTitle>
            <CardDescription>
              Jika ada kerusakan atau keterlambatan, isi nominal denda agar otomatis ditagihkan ke warga dan masuk antrean Bendahara
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConfirmReturn} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nominal Denda (Rp, isi 0 jika aman)</label>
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
                <label className="text-xs font-medium text-muted-foreground">Catatan Kondisi / Keterlambatan</label>
                <Input
                  placeholder="Contoh: Kondisi baik / Terlambat 2 hari..."
                  value={returnFineNotes}
                  onChange={(e) => setReturnFineNotes(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setReturningLoan(null)}>Batal</Button>
                <Button type="submit" variant="success">Selesaikan Pengembalian</Button>
              </div>
            </form>
          </CardContent>
        </Card>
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Aset</th>
                  <th className="pb-3 font-medium">Peminjam</th>
                  <th className="pb-3 font-medium">Qty</th>
                  <th className="pb-3 font-medium">Tgl Pinjam - Kembali</th>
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
