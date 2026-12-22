"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle, XCircle, Image as ImageIcon, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockCashTransactions, mockUsers } from "@/lib/mock-data";
import { type CashTransaction, type User } from "@/lib/types";
import { CASH_CATEGORIES, EXPENSE_APPROVAL_THRESHOLD } from "@/lib/constants";
import { formatCurrency, formatDate, cn, getStatusBadgeColor, getStatusLabel } from "@/lib/utils";

export default function ApprovalKasPage() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission("kas", "approve");

  const [transactions, setTransactions] = useState<CashTransaction[]>(mockCashTransactions);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);

  useEffect(() => {
    fetch("/api/kas/transaksi")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.transactions)) setTransactions(data.transactions);
        if (Array.isArray(data?.users)) setUsersList(data.users);
      })
      .catch(() => {});
  }, []);

  const pendingList = transactions.filter((t) => t.status === "pending");
  const historyList = transactions.filter((t) => t.type === "expense" && t.status !== "pending");

  const getCategoryName = (catId: number) => {
    return CASH_CATEGORIES.expense.find((c) => c.id === catId)?.name || "Pengeluaran";
  };

  const getUserName = (uid: string | null) => {
    if (!uid) return "-";
    return usersList.find((u) => u.id === uid)?.full_name || uid;
  };

  const handleAction = async (id: string, status: "approved" | "rejected") => {
    try {
      const res = await fetch("/api/kas/transaksi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.transaction) {
          setTransactions((prev) => prev.map((t) => (t.id === id ? data.transaction : t)));
          return;
        }
      }
    } catch {}

    setTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status, approved_by: user?.id || "usr-1" } : t))
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Persetujuan Pengeluaran</h1>
        <p className="text-sm text-muted-foreground">
          Otorisasi pengeluaran di atas {formatCurrency(EXPENSE_APPROVAL_THRESHOLD)} oleh Ketua atau Wakil Paguyuban
        </p>
      </div>

      {!canApprove && (
        <div className="bg-muted border border-border rounded-xl p-4 flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Anda login sebagai <strong>{user?.full_name}</strong>. Hanya Ketua dan Wakil Paguyuban yang dapat menyetujui atau menolak pengeluaran.
          </p>
        </div>
      )}

      {/* Pending Approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Menunggu Persetujuan ({pendingList.length})</CardTitle>
          <CardDescription>Periksa keterangan dan lampiran nota sebelum menyetujui</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingList.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Tidak ada pengajuan pengeluaran yang menunggu persetujuan.
            </p>
          ) : (
            <div className="space-y-4">
              {pendingList.map((txn) => (
                <div key={txn.id} className="border border-border rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-secondary">
                        {getCategoryName(txn.category_id)}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDate(txn.transaction_date)}</span>
                    </div>
                    <h4 className="font-semibold text-base">{txn.description}</h4>
                    <p className="text-xs text-muted-foreground">
                      Diajukan oleh: <strong>{getUserName(txn.created_by)}</strong>
                    </p>
                    {txn.proof_image_url && (
                      <p className="text-xs text-blue-600 inline-flex items-center gap-1 pt-1">
                        <ImageIcon className="w-3.5 h-3.5" /> Lampiran nota: {txn.proof_image_url}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <p className="text-xl font-bold text-red-600">{formatCurrency(txn.amount)}</p>
                    {canApprove && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleAction(txn.id, "approved")}>
                          <CheckCircle className="w-4 h-4" />
                          Approve
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleAction(txn.id, "rejected")}>
                          <XCircle className="w-4 h-4" />
                          Tolak
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approval History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Persetujuan</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {historyList.map((txn) => (
              <div key={txn.id} className="rounded-xl border border-border p-3.5 space-y-2 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{txn.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(txn.transaction_date)} • Oleh: {getUserName(txn.approved_by)}
                    </p>
                  </div>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(txn.status))}>
                    {getStatusLabel(txn.status)}
                  </span>
                </div>
                <p className="text-base font-bold text-red-600 tabular-nums">{formatCurrency(txn.amount)}</p>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Tanggal</th>
                  <th className="pb-3 px-2 font-medium">Keterangan</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Nominal</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Diproses Oleh</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {historyList.map((txn) => (
                  <tr key={txn.id} className="hover:bg-muted/50">
                    <td className="py-3 px-2 whitespace-nowrap">{formatDate(txn.transaction_date)}</td>
                    <td className="py-3 px-2">{txn.description}</td>
                    <td className="py-3 px-2 font-semibold text-red-600 tabular-nums whitespace-nowrap">{formatCurrency(txn.amount)}</td>
                    <td className="py-3 px-2 whitespace-nowrap">{getUserName(txn.approved_by)}</td>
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
