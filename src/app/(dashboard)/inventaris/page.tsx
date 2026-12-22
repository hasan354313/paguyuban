"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Package, Plus, Search, ArrowLeftRight, MapPin, Pencil, Trash2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockInventoryItems } from "@/lib/mock-data";
import { type InventoryItem } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { DeleteInventoryDialog } from "@/components/inventaris/delete-inventory-dialog";

export default function InventarisKatalogPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission("inventaris", "create");
  const canEdit = hasPermission("inventaris", "edit");
  const canDelete = hasPermission("inventaris", "delete");

  const [items, setItems] = useState<InventoryItem[]>(mockInventoryItems);
  const [deletingItem, setDeletingItem] = useState<InventoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/inventaris")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.items)) setItems(data.items);
      })
      .catch(() => {});
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Add item form
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [totalQty, setTotalQty] = useState("1");
  const [location, setLocation] = useState("Gudang RT 01");
  const [rentalFee, setRentalFee] = useState("0");

  const filtered = items.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return item.name.toLowerCase().includes(q) || item.asset_code.toLowerCase().includes(q);
  });

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const qty = parseInt(totalQty, 10) || 1;
    try {
      const res = await fetch("/api/inventaris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_code: code.toUpperCase(),
          name,
          total_qty: qty,
          location,
          rental_fee: parseInt(rentalFee, 10) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menambah aset inventaris.");
        return;
      }
      if (data.item) {
        setItems((prev) => [data.item, ...prev]);
        setShowForm(false);
        setCode("");
        setName("");
        setTotalQty("1");
        setRentalFee("0");
        setSuccessMsg(`Aset ${data.item.asset_code} — ${data.item.name} berhasil ditambahkan.`);
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server saat menambah aset.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem || !canDelete) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inventaris/${encodeURIComponent(deletingItem.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menghapus aset inventaris.");
        setDeletingItem(null);
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== deletingItem.id));
      setSuccessMsg(`Aset ${deletingItem.asset_code} — ${deletingItem.name} berhasil dihapus permanen.`);
      setDeletingItem(null);
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghubungi server.");
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Katalog Inventaris</h1>
          <p className="text-sm text-muted-foreground">Daftar aset paguyuban, stok tersedia, dan biaya sewa</p>
        </div>
        <div className="flex gap-2">
          <Link href="/inventaris/peminjaman">
            <Button variant="outline">
              <ArrowLeftRight className="w-4 h-4" />
              Sirkulasi Peminjaman
            </Button>
          </Link>
          {canCreate && (
            <Button onClick={() => setShowForm(!showForm)}>
              <Plus className="w-4 h-4" />
              Tambah Aset
            </Button>
          )}
        </div>
      </div>

      {showForm && canCreate && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Tambah Aset Inventaris Baru</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddItem} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Kode Aset</label>
                <Input required placeholder="TND-003" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">Nama Barang</label>
                <Input required placeholder="Nama barang..." value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Jumlah Total</label>
                <Input type="number" required min={1} value={totalQty} onChange={(e) => setTotalQty(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Lokasi Penyimpanan</label>
                <Input required value={location} onChange={(e) => setLocation(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Biaya Sewa (Rp, 0 = Gratis)</label>
                <Input type="number" min={0} value={rentalFee} onChange={(e) => setRentalFee(e.target.value)} className="mt-1" />
              </div>
              <div className="md:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
                <Button type="submit">Simpan Aset</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl p-4 flex items-center gap-2 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search */}
      <div className="relative w-full sm:w-72">
        <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
        <Input
          placeholder="Cari kode atau nama aset..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <Card key={item.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-mono text-primary font-semibold">{item.asset_code}</span>
                  <CardTitle className="text-base mt-1">{item.name}</CardTitle>
                </div>
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Package className="w-4 h-4 text-primary" />
                </div>
              </div>
              <CardDescription className="flex items-center gap-1 pt-1">
                <MapPin className="w-3.5 h-3.5" /> {item.location}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center bg-muted/50 rounded-lg p-2.5">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">Total</p>
                  <p className="text-sm font-bold">{item.total_qty}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">Tersedia</p>
                  <p className="text-sm font-bold text-green-600">{item.available_qty}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">Rusak</p>
                  <p className="text-sm font-bold text-red-600">{item.damaged_qty}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-muted-foreground">
                  Biaya Sewa:{" "}
                  <strong className="text-foreground">
                    {item.rental_fee > 0 ? formatCurrency(item.rental_fee) : "Gratis"}
                  </strong>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {canEdit && (
                    <Link href={`/inventaris/${item.id}/edit`}>
                      <Button size="sm" variant="ghost" title="Edit data inventaris">
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </Link>
                  )}
                  {canDelete && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        setErrorMsg(null);
                        setSuccessMsg(null);
                        setDeletingItem(item);
                      }}
                      title="Hapus aset inventaris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </Button>
                  )}
                  <Link href={`/inventaris/peminjaman?item=${item.id}`}>
                    <Button size="sm" variant="outline" disabled={item.available_qty === 0}>
                      {item.available_qty > 0 ? "Ajukan Pinjam" : "Stok Habis"}
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {deletingItem && canDelete && (
        <DeleteInventoryDialog
          assetCode={deletingItem.asset_code}
          name={deletingItem.name}
          isDeleting={isDeleting}
          onCancel={() => setDeletingItem(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
