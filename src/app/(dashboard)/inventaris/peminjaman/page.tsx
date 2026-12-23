"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Plus, CheckCircle, XCircle, RotateCcw, AlertTriangle, X, Trash2, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { type InventoryLoan, type InventoryItem, type User } from "@/lib/types";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";

export default function PeminjamanInventarisPage() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission("inventaris", "approve_loan");
  const isInventaris = user?.role === "inventaris";
  const canApproveDelete = hasPermission("inventaris", "approve_delete");
  const showActionColumn = canApprove || isInventaris || canApproveDelete;

  const [loans, setLoans] = useState<InventoryLoan[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [deletingLoan, setDeletingLoan] = useState<InventoryLoan | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [processingDeleteId, setProcessingDeleteId] = useState<string | null>(null);

  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [loanDate, setLoanDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const syncLoadedItems = useCallback((loadedItems: InventoryItem[], requestedQueryItem?: string | null) => {
    setItems(loadedItems);
    setItemId((prev) => {
      if (requestedQueryItem && loadedItems.some((i) => i.id === requestedQueryItem)) {
        return requestedQueryItem;
      }
      if (prev && loadedItems.some((i) => i.id === prev)) {
        return prev;
      }
      return loadedItems.find((i) => i.available_qty > 0)?.id || loadedItems[0]?.id || "";
    });
  }, []);

  const loadLoansData = useCallback(async () => {
    try {
      const res = await fetch("/api/inventaris/peminjaman");
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({
          type: "error",
          text: data?.error || "Gagal memuat data peminjaman dari server.",
        });
        return;
      }
      if (Array.isArray(data?.loans)) setLoans(data.loans);
      if (Array.isArray(data?.items)) syncLoadedItems(data.items);
      if (Array.isArray(data?.users)) setUsersList(data.users);
    } catch {
      setActionMsg({
        type: "error",
        text: "Tidak dapat terhubung ke server/database saat memuat data peminjaman.",
      });
    } finally {
      setIsLoadingData(false);
    }
  }, [syncLoadedItems]);

  useEffect(() => {
    let active = true;
    const queryItem =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("item") : null;

    fetch("/api/inventaris/peminjaman")
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        const now = new Date();
        const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
        setLoanDate((prev) => prev || now.toLocaleDateString("en-CA"));
        setDueDate((prev) => prev || due.toLocaleDateString("en-CA"));
        if (!ok) {
          setActionMsg({
            type: "error",
            text: data?.error || "Gagal memuat data peminjaman dari server.",
          });
          return;
        }
        if (Array.isArray(data?.loans)) setLoans(data.loans);
        if (Array.isArray(data?.items)) {
          syncLoadedItems(data.items, queryItem);
          if (queryItem && data.items.some((i: InventoryItem) => i.id === queryItem)) {
            setShowRequestForm(true);
          }
        }
        if (Array.isArray(data?.users)) setUsersList(data.users);
      })
      .catch(() => {
        if (!active) return;
        setActionMsg({
          type: "error",
          text: "Tidak dapat terhubung ke server/database saat memuat data peminjaman.",
        });
      })
      .finally(() => {
        if (active) setIsLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [syncLoadedItems]);

  const getItem = (id: string) => items.find((i) => i.id === id);
  const getUserName = (id: string) => usersList.find((u) => u.id === id)?.full_name || id;
  const pendingDeleteLoans = loans.filter((l) => l.delete_request_status === "pending");

  const selectedItem = items.find((i) => i.id === itemId) ?? items[0];
  const effectiveItemId = selectedItem?.id || "";
  const availableQty = selectedItem?.available_qty ?? 0;
  const requestedQty = parseInt(qty, 10) || 0;
  const isOutOfStock = !!selectedItem && availableQty <= 0;
  const isExceedingStock = !!selectedItem && !isOutOfStock && requestedQty > availableQty;
  const isStockInvalid = isLoadingData || !selectedItem || isOutOfStock || isExceedingStock || requestedQty <= 0;

  const stockWarningMessage = isLoadingData
    ? null
    : !selectedItem
    ? "Belum ada aset inventaris yang tersedia untuk dipinjam."
    : isOutOfStock
    ? `Stok "${selectedItem.name}" sedang kosong (0 tersedia). Pengajuan peminjaman tidak dapat dilakukan.`
    : isExceedingStock
    ? `Jumlah pinjam (${requestedQty} unit) melebihi stok yang tersedia (${availableQty} unit). Kurangi jumlah pinjam atau pilih aset lain.`
    : null;

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setActionMsg(null);

    if (isStockInvalid || !effectiveItemId) {
      setErrorMsg(stockWarningMessage || "Jumlah peminjaman tidak valid.");
      return;
    }

    try {
      const res = await fetch("/api/inventaris/peminjaman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: effectiveItemId,
          qty: requestedQty,
          loan_date: loanDate,
          due_date: dueDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Gagal mengajukan peminjaman.");
        return;
      }
      if (data.loan) {
        setLoans((prev) => [data.loan, ...prev]);
        setShowRequestForm(false);
        setActionMsg({ type: "success", text: "Pengajuan peminjaman berhasil dikirim." });
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    }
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
  ): Promise<boolean> => {
    setActionMsg(null);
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
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: "error", text: data?.error || "Gagal memperbarui status peminjaman." });
        return false;
      }
      await loadLoansData();
      return true;
    } catch {
      setActionMsg({ type: "error", text: "Tidak dapat terhubung ke server/database." });
      return false;
    }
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
    const ok = await handleUpdateStatus(returningLoan.id, "returned", fee, conditionNote);
    setReturningLoan(null);
    if (ok && fee > 0) {
      alert(
        `Barang dikembalikan dengan denda ${formatCurrency(fee)}. Tagihan denda muncul di Dashboard Warga peminjam dan menu Denda Peminjaman Bendahara.`
      );
    }
  };

  const handleRequestDeleteLoan = async () => {
    if (!deletingLoan || !isInventaris || isSubmittingDelete) return;
    setActionMsg(null);
    setIsSubmittingDelete(true);
    try {
      const res = await fetch("/api/inventaris/peminjaman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_delete",
          loan_id: deletingLoan.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: "error", text: data.error || "Gagal mengajukan hapus riwayat." });
        setDeletingLoan(null);
        return;
      }
      if (data.loan) {
        setLoans((prev) => prev.map((l) => (l.id === deletingLoan.id ? data.loan : l)));
      }
      setActionMsg({
        type: "success",
        text: `Pengajuan hapus riwayat "${getItem(deletingLoan.item_id)?.name || deletingLoan.item_id}" telah dikirim ke Ketua Paguyuban untuk persetujuan.`,
      });
      setDeletingLoan(null);
    } catch {
      setActionMsg({ type: "error", text: "Tidak dapat terhubung ke server." });
      setDeletingLoan(null);
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  const handleKetuaDeleteDecision = async (loanId: string, decision: "approve_delete" | "reject_delete") => {
    if (!canApproveDelete || processingDeleteId) return;
    setActionMsg(null);
    setProcessingDeleteId(loanId);
    try {
      const res = await fetch("/api/inventaris/peminjaman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: decision, loan_id: loanId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: "error", text: data.error || "Gagal memproses pengajuan hapus." });
        return;
      }
      if (decision === "approve_delete") {
        setLoans((prev) => prev.filter((l) => l.id !== loanId));
        setActionMsg({
          type: "success",
          text: "Pengajuan hapus disetujui Ketua. Riwayat peminjaman berhasil dihapus permanen.",
        });
      } else {
        if (data.loan) {
          setLoans((prev) => prev.map((l) => (l.id === loanId ? data.loan : l)));
        }
        setActionMsg({
          type: "success",
          text: "Pengajuan hapus riwayat peminjaman ditolak Ketua.",
        });
      }
    } catch {
      setActionMsg({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setProcessingDeleteId(null);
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

      {/* Modal Konfirmasi Pengajuan Hapus Riwayat Peminjaman (Seksi Inventaris) */}
      {deletingLoan && isInventaris && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isSubmittingDelete && setDeletingLoan(null)}
        >
          <Card
            className="w-full max-w-md shadow-2xl border-destructive/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-destructive">
                <Trash2 className="w-4 h-4" />
                Ajukan Hapus Riwayat Peminjaman
              </CardTitle>
              <CardDescription>
                Riwayat:{" "}
                <strong className="text-foreground">
                  {getItem(deletingLoan.item_id)?.name || deletingLoan.item_id} ({deletingLoan.qty} unit)
                </strong>{" "}
                oleh <strong className="text-foreground">{getUserName(deletingLoan.borrower_id)}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 rounded-lg p-3">
                Pengajuan hapus oleh Seksi Inventaris memerlukan persetujuan{" "}
                <strong>Ketua Paguyuban</strong>. Data riwayat baru terhapus permanen setelah disetujui Ketua.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmittingDelete}
                  onClick={() => setDeletingLoan(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isSubmittingDelete}
                  onClick={handleRequestDeleteLoan}
                >
                  {isSubmittingDelete ? "Mengirim..." : "Ajukan Hapus ke Ketua"}
                </Button>
              </div>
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
                  value={effectiveItemId}
                  onChange={(e) => {
                    setItemId(e.target.value);
                    setErrorMsg(null);
                  }}
                >
                  {items.length === 0 && (
                    <option value="">{isLoadingData ? "Memuat aset..." : "Belum ada aset"}</option>
                  )}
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

      {actionMsg && (
        <div
          className={cn(
            "rounded-xl p-4 flex items-center gap-2 text-sm border",
            actionMsg.type === "success"
              ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200"
              : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
          )}
        >
          {actionMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-green-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* Panel Persetujuan Penghapusan Riwayat Peminjaman (Ketua & Seksi Inventaris) */}
      {(canApproveDelete || isInventaris) && pendingDeleteLoans.length > 0 && (
        <Card className="border-amber-400/60 bg-amber-50/40 dark:bg-amber-950/15">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              Pengajuan Hapus Riwayat Menunggu Persetujuan Ketua ({pendingDeleteLoans.length})
            </CardTitle>
            <CardDescription>
              {canApproveDelete
                ? "Seksi Inventaris mengajukan penghapusan riwayat berikut. Klik Setujui Hapus untuk menghapus permanen dari database."
                : "Daftar pengajuan hapus riwayat peminjaman Anda yang sedang menunggu persetujuan Ketua Paguyuban."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingDeleteLoans.map((loan) => {
              const item = getItem(loan.item_id);
              const requesterName = loan.delete_requested_by ? getUserName(loan.delete_requested_by) : "Seksi Inventaris";
              return (
                <div
                  key={loan.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-background p-3 text-sm"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold">
                      {item?.name || loan.item_id} ({loan.qty} unit) — {getUserName(loan.borrower_id)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Pinjam: {formatDate(loan.loan_date)} s/d {formatDate(loan.due_date)} • Diajukan oleh:{" "}
                      <strong>{requesterName}</strong>
                    </p>
                  </div>
                  {canApproveDelete ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={processingDeleteId === loan.id}
                        onClick={() => handleKetuaDeleteDecision(loan.id, "reject_delete")}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tolak
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={processingDeleteId === loan.id}
                        onClick={() => handleKetuaDeleteDecision(loan.id, "approve_delete")}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Setujui Hapus
                      </Button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 shrink-0">
                      <Clock className="w-3 h-3" /> Menunggu Acc Ketua
                    </span>
                  )}
                </div>
              );
            })}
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

                  {showActionColumn && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {canApprove && loan.status === "requested" && (
                        <>
                          <Button size="sm" variant="success" className="flex-1" onClick={() => handleUpdateStatus(loan.id, "borrowed")}>
                            <CheckCircle className="w-3.5 h-3.5" /> Setujui
                          </Button>
                          <Button size="sm" variant="destructive" className="flex-1" onClick={() => handleUpdateStatus(loan.id, "rejected")}>
                            <XCircle className="w-3.5 h-3.5" /> Tolak
                          </Button>
                        </>
                      )}
                      {canApprove && (loan.status === "approved" || loan.status === "borrowed") && (
                        <Button size="sm" variant="outline" className="w-full" onClick={() => handleReturnWithCheck(loan)}>
                          <RotateCcw className="w-3.5 h-3.5" /> Selesai / Kembali
                        </Button>
                      )}
                      {(loan.status === "returned" || loan.status === "rejected") && (
                        <>
                          {loan.delete_request_status === "pending" ? (
                            canApproveDelete ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="flex-1"
                                  disabled={processingDeleteId === loan.id}
                                  onClick={() => handleKetuaDeleteDecision(loan.id, "approve_delete")}
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Setujui Hapus
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="flex-1"
                                  disabled={processingDeleteId === loan.id}
                                  onClick={() => handleKetuaDeleteDecision(loan.id, "reject_delete")}
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Tolak
                                </Button>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                                <Clock className="w-3 h-3" /> Menunggu Acc Ketua
                              </span>
                            )
                          ) : (
                            isInventaris && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 ml-auto"
                                disabled={loan.damage_fee > 0 && loan.damage_fee_status === "unpaid"}
                                title={
                                  loan.damage_fee > 0 && loan.damage_fee_status === "unpaid"
                                    ? "Denda kerusakan belum lunas tidak dapat dihapus"
                                    : "Ajukan hapus riwayat peminjaman ke Ketua"
                                }
                                onClick={() => {
                                  setActionMsg(null);
                                  setDeletingLoan(loan);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {loan.delete_request_status === "rejected" ? "Ajukan Hapus Lagi" : "Hapus"}
                              </Button>
                            )
                          )}
                        </>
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
                  {showActionColumn && <th className="pb-3 font-medium text-right">Aksi</th>}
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
                      {showActionColumn && (
                        <td className="py-3 text-right space-x-1 whitespace-nowrap">
                          {canApprove && loan.status === "requested" && (
                            <>
                              <Button size="sm" variant="success" onClick={() => handleUpdateStatus(loan.id, "borrowed")}>
                                <CheckCircle className="w-3.5 h-3.5" /> Setujui
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleUpdateStatus(loan.id, "rejected")}>
                                <XCircle className="w-3.5 h-3.5" /> Tolak
                              </Button>
                            </>
                          )}
                          {canApprove && (loan.status === "approved" || loan.status === "borrowed") && (
                            <Button size="sm" variant="outline" onClick={() => handleReturnWithCheck(loan)}>
                              <RotateCcw className="w-3.5 h-3.5" /> Selesai / Kembali
                            </Button>
                          )}
                          {(loan.status === "returned" || loan.status === "rejected") && (
                            <>
                              {loan.delete_request_status === "pending" ? (
                                canApproveDelete ? (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      disabled={processingDeleteId === loan.id}
                                      onClick={() => handleKetuaDeleteDecision(loan.id, "approve_delete")}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Setujui Hapus
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={processingDeleteId === loan.id}
                                      onClick={() => handleKetuaDeleteDecision(loan.id, "reject_delete")}
                                    >
                                      <XCircle className="w-3.5 h-3.5" /> Tolak
                                    </Button>
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                                    <Clock className="w-3 h-3" /> Menunggu Acc Ketua
                                  </span>
                                )
                              ) : (
                                isInventaris && (
                                  <span className="inline-flex items-center gap-1.5">
                                    {loan.delete_request_status === "rejected" && (
                                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
                                        Ditolak Ketua
                                      </span>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                      disabled={loan.damage_fee > 0 && loan.damage_fee_status === "unpaid"}
                                      title={
                                        loan.damage_fee > 0 && loan.damage_fee_status === "unpaid"
                                          ? "Denda kerusakan belum lunas tidak dapat dihapus"
                                          : "Ajukan hapus riwayat peminjaman ke Ketua"
                                      }
                                      onClick={() => {
                                        setActionMsg(null);
                                        setDeletingLoan(loan);
                                      }}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                                    </Button>
                                  </span>
                                )
                              )}
                            </>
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
