"use client";

import React, { useState, useEffect } from "react";
import { Plus, ArrowUpRight, ArrowDownRight, Image as ImageIcon, Search, Pencil, X, Eye, AlertCircle, CheckCircle2, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockCashTransactions, mockUsers } from "@/lib/mock-data";
import { type CashTransaction, type TransactionType, type User } from "@/lib/types";
import { CASH_CATEGORIES, EXPENSE_APPROVAL_THRESHOLD } from "@/lib/constants";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel, generateId } from "@/lib/utils";

export default function BukuKasPage() {
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission("kas", "create");
  const isBendahara = user?.role === "bendahara";

  const [transactions, setTransactions] = useState<CashTransaction[]>(mockCashTransactions);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);

  useEffect(() => {
    setFormDate(new Date().toLocaleDateString("en-CA"));
    fetch("/api/kas/transaksi")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.transactions)) setTransactions(data.transactions);
        if (Array.isArray(data?.users)) setUsersList(data.users);
      })
      .catch(() => {});
  }, []);
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formType, setFormType] = useState<TransactionType>("expense");
  const [formCategory, setFormCategory] = useState<number>(7);
  const [formAmount, setFormAmount] = useState<string>("");
  const [formDesc, setFormDesc] = useState<string>("");
  const [formDate, setFormDate] = useState<string>("");
  const [formProofFile, setFormProofFile] = useState<File | null>(null);
  const [formProofName, setFormProofName] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Popup preview nota (semua hak akses)
  const [previewTxn, setPreviewTxn] = useState<CashTransaction | null>(null);
  const [previewImgError, setPreviewImgError] = useState(false);

  // Popup edit transaksi (khusus Bendahara)
  const [editingTxn, setEditingTxn] = useState<CashTransaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>("expense");
  const [editCategory, setEditCategory] = useState<number>(7);
  const [editAmount, setEditAmount] = useState<string>("");
  const [editDesc, setEditDesc] = useState<string>("");
  const [editDate, setEditDate] = useState<string>("");
  const [editProofFile, setEditProofFile] = useState<File | null>(null);
  const [editProofUrl, setEditProofUrl] = useState<string>("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const getCategoryName = (catId: number) => {
    const all = [...CASH_CATEGORIES.income, ...CASH_CATEGORIES.expense];
    return all.find((c) => c.id === catId)?.name || "Lainnya";
  };

  const getUserName = (uid: string | null) => {
    if (!uid) return "-";
    return usersList.find((u) => u.id === uid)?.full_name || uid;
  };

  const filtered = transactions.filter((t) => {
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (searchQuery && !t.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const uploadNotaFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload/nota", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Gagal mengunggah foto nota");
    }
    return data.url || null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const amountNum = parseFloat(formAmount);
    if (!amountNum || amountNum <= 0 || !formDesc.trim()) return;

    if (formType === "expense" && !formProofFile && !formProofName) {
      alert("Wajib melampirkan foto nota/struk untuk transaksi pengeluaran!");
      return;
    }

    try {
      let proofUrl: string | null = formProofName ? `/uploads/${formProofName}` : null;
      if (formProofFile) {
        proofUrl = await uploadNotaFile(formProofFile);
      }

      const res = await fetch("/api/kas/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_id: formCategory,
          type: formType,
          amount: amountNum,
          description: formDesc.trim(),
          proof_image_url: proofUrl,
          transaction_date: formDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan transaksi");
        return;
      }
      if (data.transaction) {
        setTransactions((prev) => [data.transaction, ...prev]);
        setShowForm(false);
        setFormAmount("");
        setFormDesc("");
        setFormProofFile(null);
        setFormProofName("");
        setSuccessMsg("Transaksi kas berhasil dicatat.");
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.message) {
        setErrorMsg(err.message);
        return;
      }
    }

    const needsApproval = formType === "expense" && amountNum > EXPENSE_APPROVAL_THRESHOLD;

    const newTxn: CashTransaction = {
      id: `txn-${generateId()}`,
      category_id: formCategory,
      type: formType,
      amount: amountNum,
      description: formDesc.trim(),
      proof_image_url: formProofName ? `/uploads/${formProofName}` : null,
      status: needsApproval ? "pending" : "approved",
      reference_type: "manual",
      reference_id: null,
      created_by: user?.id || "usr-5",
      approved_by: needsApproval ? null : user?.id || "usr-5",
      transaction_date: formDate,
    };

    setTransactions((prev) => [newTxn, ...prev]);
    setShowForm(false);
    setFormAmount("");
    setFormDesc("");
    setFormProofFile(null);
    setFormProofName("");
  };

  const handleOpenPreview = (txn: CashTransaction) => {
    setPreviewImgError(false);
    setPreviewTxn(txn);
  };

  const handleStartEdit = (txn: CashTransaction) => {
    if (!isBendahara) return;
    setEditingTxn(txn);
    setEditType(txn.type);
    setEditCategory(txn.category_id);
    setEditAmount(String(txn.amount));
    setEditDesc(txn.description);
    setEditDate(txn.transaction_date);
    setEditProofUrl(txn.proof_image_url || "");
    setEditProofFile(null);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBendahara || !editingTxn || isSavingEdit) return;
    setEditError(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    const numAmount = parseFloat(editAmount);
    if (!numAmount || numAmount <= 0 || !editDesc.trim()) {
      setEditError("Nominal dan keterangan wajib diisi.");
      return;
    }

    setIsSavingEdit(true);
    try {
      let nextProofUrl: string | null = editProofUrl || null;
      if (editProofFile) {
        nextProofUrl = await uploadNotaFile(editProofFile);
      }
      if (editType === "expense" && !nextProofUrl) {
        setEditError("Pengeluaran wajib melampirkan foto nota/struk.");
        setIsSavingEdit(false);
        return;
      }

      const res = await fetch("/api/kas/transaksi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: editingTxn.id,
          category_id: editCategory,
          type: editType,
          amount: numAmount,
          description: editDesc.trim(),
          proof_image_url: nextProofUrl,
          transaction_date: editDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui transaksi.");
        return;
      }
      if (data.transaction) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === editingTxn.id ? data.transaction : t))
        );
        setSuccessMsg(`Transaksi "${data.transaction.description}" berhasil diperbarui.`);
        setEditingTxn(null);
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Gagal memperbarui transaksi.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Buku Kas Umum</h1>
          <p className="text-sm text-muted-foreground">Catatan seluruh pemasukan dan pengeluaran kas perumahan</p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4" />
            {showForm ? "Tutup Form" : "Tambah Transaksi"}
          </Button>
        )}
      </div>

      {/* Banners */}
      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setErrorMsg(null)}>Tutup</Button>
        </div>
      )}
      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSuccessMsg(null)}>Tutup</Button>
        </div>
      )}

      {/* Add Transaction Form */}
      {showForm && canCreate && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Catat Transaksi Kas Baru</CardTitle>
            <CardDescription>
              Pengeluaran di atas {formatCurrency(EXPENSE_APPROVAL_THRESHOLD)} otomatis berstatus Menunggu Persetujuan Ketua/Wakil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Jenis Transaksi</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={formType}
                  onChange={(e) => {
                    const t = e.target.value as TransactionType;
                    setFormType(t);
                    setFormCategory(t === "income" ? 1 : 7);
                  }}
                >
                  <option value="income">Pemasukan</option>
                  <option value="expense">Pengeluaran</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Kategori</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={formCategory}
                  onChange={(e) => setFormCategory(Number(e.target.value))}
                >
                  {CASH_CATEGORIES[formType].map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Nominal (Rp)</label>
                <Input
                  type="number"
                  required
                  min={1000}
                  placeholder="Contoh: 250000"
                  className="mt-1"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Tanggal Transaksi</label>
                <Input
                  type="date"
                  required
                  className="mt-1"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">Keterangan</label>
                <Input
                  required
                  placeholder="Deskripsi transaksi..."
                  className="mt-1"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                />
              </div>

              {formType === "expense" && (
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Lampiran Foto Nota / Struk (Wajib untuk Pengeluaran)
                  </label>
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="mt-1"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setFormProofFile(f);
                      setFormProofName(f?.name || "");
                    }}
                  />
                </div>
              )}

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
                <Button type="submit">Simpan Transaksi</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-2">
          <Button variant={typeFilter === "all" ? "default" : "outline"} size="sm" onClick={() => setTypeFilter("all")}>Semua</Button>
          <Button variant={typeFilter === "income" ? "default" : "outline"} size="sm" onClick={() => setTypeFilter("income")}>Pemasukan</Button>
          <Button variant={typeFilter === "expense" ? "default" : "outline"} size="sm" onClick={() => setTypeFilter("expense")}>Pengeluaran</Button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Cari keterangan..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Table & Mobile Cards */}
      <Card>
        <CardContent className="pt-6">
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {filtered.map((txn) => (
              <div key={txn.id} className="rounded-xl border border-border p-3.5 space-y-2 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{formatDate(txn.transaction_date)} • {getCategoryName(txn.category_id)}</p>
                    <p className="font-semibold text-sm mt-0.5">{txn.description}</p>
                    <p className="text-xs text-muted-foreground">Dicatat: {getUserName(txn.created_by)}</p>
                  </div>
                  <span className={cn("text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(txn.status))}>
                    {getStatusLabel(txn.status)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <span className={cn("font-bold text-sm inline-flex items-center gap-1", txn.type === "income" ? "text-green-600" : "text-red-600")}>
                    {txn.type === "income" ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    {formatCurrency(txn.amount)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {txn.proof_image_url && (
                      <Button size="sm" variant="outline" onClick={() => handleOpenPreview(txn)}>
                        <Eye className="w-3.5 h-3.5" /> Nota
                      </Button>
                    )}
                    {isBendahara && (
                      <Button size="sm" variant="outline" onClick={() => handleStartEdit(txn)}>
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop & Tablet Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Tanggal</th>
                  <th className="pb-3 font-medium">Kategori</th>
                  <th className="pb-3 font-medium">Keterangan</th>
                  <th className="pb-3 font-medium">Dicatat Oleh</th>
                  <th className="pb-3 font-medium">Nota</th>
                  <th className="pb-3 font-medium">Nominal</th>
                  <th className="pb-3 font-medium">Status</th>
                  {isBendahara && <th className="pb-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((txn) => (
                  <tr key={txn.id} className="hover:bg-muted/50">
                    <td className="py-3 whitespace-nowrap">{formatDate(txn.transaction_date)}</td>
                    <td className="py-3">{getCategoryName(txn.category_id)}</td>
                    <td className="py-3 max-w-xs">{txn.description}</td>
                    <td className="py-3 text-muted-foreground">{getUserName(txn.created_by)}</td>
                    <td className="py-3">
                      {txn.proof_image_url ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenPreview(txn)}
                          className="h-7 px-2.5 text-xs text-primary border-primary/30 hover:bg-primary/10"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Lihat Nota
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className={cn("py-3 font-semibold whitespace-nowrap", txn.type === "income" ? "text-green-600" : "text-red-600")}>
                      <span className="inline-flex items-center gap-1">
                        {txn.type === "income" ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                        {formatCurrency(txn.amount)}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", getStatusBadgeColor(txn.status))}>
                        {getStatusLabel(txn.status)}
                      </span>
                    </td>
                    {isBendahara && (
                      <td className="py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => handleStartEdit(txn)}>
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Popup Preview Nota Pengeluaran (Untuk Semua Hak Akses) */}
      {previewTxn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setPreviewTxn(null)}
        >
          <Card
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4 border-b border-border">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-primary" />
                  Pratinjau Nota / Bukti Transaksi
                </CardTitle>
                <CardDescription className="mt-1">
                  {formatDate(previewTxn.transaction_date)} • {getCategoryName(previewTxn.category_id)}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setPreviewTxn(null)}
                aria-label="Tutup popup nota"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Keterangan:</span>
                  <span className="font-medium text-right">{previewTxn.description}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Nominal:</span>
                  <span className="font-bold text-red-600">{formatCurrency(previewTxn.amount)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Dicatat Oleh:</span>
                  <span className="font-medium">{getUserName(previewTxn.created_by)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Status:</span>
                  <span className={cn("px-2 py-0.5 rounded-full font-medium", getStatusBadgeColor(previewTxn.status))}>
                    {getStatusLabel(previewTxn.status)}
                  </span>
                </div>
              </div>

              {previewTxn.proof_image_url && !previewImgError ? (
                <div className="rounded-xl border border-border overflow-hidden bg-muted/20 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewTxn.proof_image_url}
                    alt={`Nota ${previewTxn.description}`}
                    className="max-h-[55vh] w-auto object-contain"
                    onError={() => setPreviewImgError(true)}
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-2 bg-muted/20">
                  <ImageIcon className="w-8 h-8 text-muted-foreground mx-auto" />
                  <p className="text-xs font-medium text-foreground">
                    File gambar nota belum tersedia di folder server
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground break-all">
                    {previewTxn.proof_image_url || "-"}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                {previewTxn.proof_image_url && !previewImgError && (
                  <a
                    href={previewTxn.proof_image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 h-9 text-xs font-medium hover:bg-accent"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka Ukuran Penuh
                  </a>
                )}
                <Button type="button" variant="secondary" onClick={() => setPreviewTxn(null)}>
                  Tutup
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Popup Edit Transaksi Kas (Khusus Bendahara) */}
      {editingTxn && isBendahara && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isSavingEdit && setEditingTxn(null)}
        >
          <Card
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4 border-b border-border">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-primary" />
                  Edit Transaksi Kas
                </CardTitle>
                <CardDescription className="mt-1">
                  Khusus Bendahara • Pengeluaran di atas {formatCurrency(EXPENSE_APPROVAL_THRESHOLD)} memerlukan persetujuan ulang Ketua/Wakil jika nominal diubah.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isSavingEdit}
                onClick={() => setEditingTxn(null)}
                aria-label="Tutup modal edit"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              {editError && (
                <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Jenis Transaksi</label>
                  <select
                    disabled={isSavingEdit}
                    className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    value={editType}
                    onChange={(e) => {
                      const t = e.target.value as TransactionType;
                      setEditType(t);
                      setEditCategory(t === "income" ? 1 : 7);
                    }}
                  >
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Kategori</label>
                  <select
                    disabled={isSavingEdit}
                    className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    value={editCategory}
                    onChange={(e) => setEditCategory(Number(e.target.value))}
                  >
                    {CASH_CATEGORIES[editType].map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Nominal (Rp)</label>
                  <Input
                    type="number"
                    required
                    min={1000}
                    disabled={isSavingEdit}
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Tanggal Transaksi</label>
                  <Input
                    type="date"
                    required
                    disabled={isSavingEdit}
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">Keterangan</label>
                  <Input
                    required
                    disabled={isSavingEdit}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="mt-1"
                  />
                </div>
                {editType === "expense" && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Ganti Foto Nota / Struk (Opsional)
                    </label>
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isSavingEdit}
                      onChange={(e) => setEditProofFile(e.target.files?.[0] || null)}
                      className="mt-1"
                    />
                    {editProofUrl && !editProofFile && (
                      <p className="text-[11px] text-muted-foreground mt-1 truncate">
                        Nota saat ini: <code className="font-mono">{editProofUrl}</code>
                      </p>
                    )}
                  </div>
                )}
                <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingEdit}
                    onClick={() => setEditingTxn(null)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={isSavingEdit}>
                    {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
