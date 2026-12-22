"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save, Package, AlertCircle, CheckCircle2, ShieldAlert, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockInventoryItems } from "@/lib/mock-data";
import { DeleteInventoryDialog } from "@/components/inventaris/delete-inventory-dialog";

function EditInventarisForm() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, hasPermission } = useAuth();
  const canEdit = hasPermission("inventaris", "edit");
  const canDelete = hasPermission("inventaris", "delete");

  const itemId = params?.id;
  const fallbackItem = mockInventoryItems.find((i) => i.id === itemId);

  const [assetCode, setAssetCode] = useState(fallbackItem?.asset_code || "");
  const [name, setName] = useState(fallbackItem?.name || "");
  const [totalQty, setTotalQty] = useState(String(fallbackItem?.total_qty ?? 0));
  const [availableQty, setAvailableQty] = useState(String(fallbackItem?.available_qty ?? 0));
  const [damagedQty, setDamagedQty] = useState(String(fallbackItem?.damaged_qty ?? 0));
  const [location, setLocation] = useState(fallbackItem?.location || "");
  const [rentalFee, setRentalFee] = useState(String(fallbackItem?.rental_fee ?? 0));

  const [isLoading, setIsLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!itemId) return;
    fetch(`/api/inventaris/${encodeURIComponent(itemId)}`)
      .then((res) => {
        if (res.status === 404) {
          if (!fallbackItem) setNotFound(true);
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (data?.item) {
          setAssetCode(data.item.asset_code);
          setName(data.item.name);
          setTotalQty(String(data.item.total_qty));
          setAvailableQty(String(data.item.available_qty));
          setDamagedQty(String(data.item.damaged_qty));
          setLocation(data.item.location);
          setRentalFee(String(data.item.rental_fee));
          setNotFound(false);
        }
      })
      .catch(() => {
        if (!fallbackItem) setNotFound(true);
      });
  }, [itemId, fallbackItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !itemId) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const tQty = parseInt(totalQty, 10) || 0;
    const aQty = parseInt(availableQty, 10) || 0;
    const dQty = parseInt(damagedQty, 10) || 0;
    const fee = parseInt(rentalFee, 10) || 0;

    if (aQty + dQty > tQty) {
      setErrorMsg("Stok Tersedia + Stok Rusak tidak boleh melebihi Jumlah Total.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/inventaris/${encodeURIComponent(itemId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          asset_code: assetCode,
          name,
          total_qty: tQty,
          available_qty: aQty,
          damaged_qty: dQty,
          location,
          rental_fee: fee,
        }),
      });

      if (res.ok) {
        setSuccessMsg("Data inventaris berhasil diperbarui!");
        setTimeout(() => {
          router.push("/inventaris");
        }, 900);
        return;
      }

      if (res.status === 400 || res.status === 403 || res.status === 404) {
        const data = await res.json();
        setErrorMsg(data.error || "Gagal memperbarui data inventaris.");
        return;
      }
    } catch {
      // Fallback jika API/DB belum aktif
    } finally {
      setIsLoading(false);
    }

    setSuccessMsg("Perubahan disimpan (mode simulasi lokal).");
    setTimeout(() => {
      router.push("/inventaris");
    }, 900);
  };

  const handleConfirmDelete = async () => {
    if (!canDelete || !itemId) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inventaris/${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menghapus aset inventaris.");
        setShowDeleteModal(false);
        return;
      }
      setShowDeleteModal(false);
      setSuccessMsg(`Aset ${assetCode} — ${name} berhasil dihapus permanen.`);
      setTimeout(() => {
        router.push("/inventaris");
      }, 700);
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghubungi server.");
      setShowDeleteModal(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <Card>
          <CardContent className="p-6 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
            <h2 className="text-lg font-bold">Aset Inventaris Tidak Ditemukan</h2>
            <p className="text-sm text-muted-foreground">Data aset dengan ID tersebut tidak tersedia.</p>
            <Link href="/inventaris">
              <Button variant="outline">
                <ArrowLeft className="w-4 h-4" /> Kembali ke Katalog
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Edit Data Inventaris</h1>
          <p className="text-sm text-muted-foreground">Perbarui informasi aset, stok tersedia, kondisi rusak, dan biaya sewa</p>
        </div>
        <Link href="/inventaris">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4" /> Kembali
          </Button>
        </Link>
      </div>

      {!canEdit && (
        <div className="bg-muted border border-border rounded-xl p-4 flex items-center gap-3 text-sm text-muted-foreground">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>Hanya Ketua Paguyuban, Wakil Paguyuban, dan Seksi Inventaris yang dapat mengubah data aset.</span>
        </div>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="w-5 h-5 text-primary" />
            Detail Aset ({assetCode || "..."})
          </CardTitle>
          <CardDescription>Pastikan total stok tersedia dan rusak tidak melebihi jumlah total aset</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Kode Aset</label>
              <Input
                required
                disabled={!canEdit}
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Nama Barang</label>
              <Input
                required
                disabled={!canEdit}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Lokasi Penyimpanan</label>
              <Input
                required
                disabled={!canEdit}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Jumlah Total</label>
              <Input
                type="number"
                required
                min={0}
                disabled={!canEdit}
                value={totalQty}
                onChange={(e) => setTotalQty(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Stok Tersedia</label>
              <Input
                type="number"
                required
                min={0}
                disabled={!canEdit}
                value={availableQty}
                onChange={(e) => setAvailableQty(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Stok Rusak</label>
              <Input
                type="number"
                required
                min={0}
                disabled={!canEdit}
                value={damagedQty}
                onChange={(e) => setDamagedQty(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Biaya Sewa (Rp, 0 = Gratis)</label>
              <Input
                type="number"
                required
                min={0}
                disabled={!canEdit}
                value={rentalFee}
                onChange={(e) => setRentalFee(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
              <div>
                {canDelete && (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isLoading || isDeleting}
                    onClick={() => setShowDeleteModal(true)}
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus Aset
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Link href="/inventaris">
                  <Button type="button" variant="outline">Batal</Button>
                </Link>
                {canEdit && (
                  <Button type="submit" disabled={isLoading || isDeleting}>
                    <Save className="w-4 h-4" />
                    {isLoading ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                )}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {showDeleteModal && canDelete && (
        <DeleteInventoryDialog
          assetCode={assetCode || itemId || ""}
          name={name || "Aset Inventaris"}
          isDeleting={isDeleting}
          onCancel={() => setShowDeleteModal(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}

export default function EditInventarisPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat data aset...</div>}>
      <EditInventarisForm />
    </Suspense>
  );
}
