"use client";

import React, { useState, useEffect } from "react";
import { Plus, ArrowUpRight, ArrowDownRight, Image as ImageIcon, Search } from "lucide-react";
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
  const [formProofName, setFormProofName] = useState<string>("");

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(formAmount);
    if (!amountNum || amountNum <= 0 || !formDesc.trim()) return;

    if (formType === "expense" && !formProofName) {
      alert("Wajib melampirkan foto nota/struk untuk transaksi pengeluaran!");
      return;
    }

    try {
      const res = await fetch("/api/kas/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_id: formCategory,
          type: formType,
          amount: amountNum,
          description: formDesc.trim(),
          proof_image_url: formProofName ? `/uploads/${formProofName}` : null,
          transaction_date: formDate,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.transaction) {
          setTransactions((prev) => [data.transaction, ...prev]);
          setShowForm(false);
          setFormAmount("");
          setFormDesc("");
          setFormProofName("");
          return;
        }
      }
    } catch {}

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
    setFormProofName("");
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
                    accept="image/*"
                    className="mt-1"
                    onChange={(e) => setFormProofName(e.target.files?.[0]?.name || "")}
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

      {/* Table */}
      <Card>
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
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
                        <span className="inline-flex items-center gap-1 text-xs text-blue-600">
                          <ImageIcon className="w-3.5 h-3.5" /> Ada
                        </span>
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
