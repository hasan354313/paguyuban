"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Package, Plus, Search, ArrowLeftRight, MapPin, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockInventoryItems } from "@/lib/mock-data";
import { type InventoryItem } from "@/lib/types";
import { formatCurrency, generateId } from "@/lib/utils";

export default function InventarisKatalogPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission("inventaris", "create");
  const canEdit = hasPermission("inventaris", "edit");

  const [items, setItems] = useState<InventoryItem[]>(mockInventoryItems);

  useEffect(() => {
    fetch("/api/inventaris")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.items?.length) setItems(data.items);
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
      if (res.ok) {
        const data = await res.json();
        if (data.item) {
          setItems((prev) => [data.item, ...prev]);
          setShowForm(false);
          setCode("");
          setName("");
          setTotalQty("1");
          setRentalFee("0");
          return;
        }
      }
    } catch {}

    const newItem: InventoryItem = {
      id: `inv-${generateId()}`,
      asset_code: code.toUpperCase(),
      name,
      total_qty: qty,
      available_qty: qty,
      damaged_qty: 0,
      location,
      rental_fee: parseInt(rentalFee, 10) || 0,
    };
    setItems((prev) => [newItem, ...prev]);
    setShowForm(false);
    setCode("");
    setName("");
    setTotalQty("1");
    setRentalFee("0");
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

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-muted-foreground">
                  Biaya Sewa:{" "}
                  <strong className="text-foreground">
                    {item.rental_fee > 0 ? formatCurrency(item.rental_fee) : "Gratis"}
                  </strong>
                </span>
                <div className="flex items-center gap-1.5">
                  {canEdit && (
                    <Link href={`/inventaris/${item.id}/edit`}>
                      <Button size="sm" variant="ghost" title="Edit data inventaris">
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </Link>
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
    </div>
  );
}
