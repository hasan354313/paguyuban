"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface DeleteInventoryDialogProps {
  assetCode: string;
  name: string;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Modal konfirmasi penghapusan aset inventaris dari database. */
export function DeleteInventoryDialog({
  assetCode,
  name,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteInventoryDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={() => !isDeleting && onCancel()}
    >
      <Card
        className="w-full max-w-md shadow-2xl border-destructive/40"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-destructive">
            <Trash2 className="w-4 h-4" />
            Hapus Aset Inventaris Permanen
          </CardTitle>
          <CardDescription>
            Apakah Anda yakin ingin menghapus aset{" "}
            <strong className="text-foreground">
              {assetCode} — {name}
            </strong>
            ?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs bg-destructive/10 text-destructive rounded-lg p-3">
            Data aset beserta riwayat peminjaman yang sudah selesai/ditolak pada aset ini akan dihapus permanen dari database MySQL.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={isDeleting} onClick={onCancel}>
              Batal
            </Button>
            <Button type="button" variant="destructive" disabled={isDeleting} onClick={onConfirm}>
              {isDeleting ? "Menghapus..." : "Ya, Hapus Permanen"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
