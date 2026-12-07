"use client";

import React, { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer, Search, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockHouses } from "@/lib/mock-data";
import { type House } from "@/lib/types";
import { BrandLogo, DocumentHeader } from "@/components/brand-logo";

export default function QRGeneratorPage() {
  const { user } = useAuth();
  const isPengurus = Boolean(user && user.role !== "warga");
  const [houses, setHouses] = useState<House[]>(mockHouses);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!isPengurus) return;
    fetch("/api/warga")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.houses)) {
          setHouses(data.houses);
        }
      })
      .catch(() => {});
  }, [isPengurus]);

  if (!isPengurus) {
    return (
      <Card className="max-w-lg mx-auto mt-10">
        <CardContent className="p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-destructive mx-auto" />
          <h2 className="text-lg font-bold text-foreground">Akses Terbatas</h2>
          <p className="text-sm text-muted-foreground">
            Halaman <strong>QR Rumah</strong> hanya dapat diakses oleh Pengurus Paguyuban.
          </p>
        </CardContent>
      </Card>
    );
  }

  const filteredHouses = houses.filter((h) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      h.block_number.toLowerCase().includes(q) ||
      h.head_of_family.toLowerCase().includes(q)
    );
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Generator Stiker QR Rumah</h1>
          <p className="text-sm text-muted-foreground">
            Cetak stiker QR unik untuk ditempel pada kotak jimpitan setiap rumah ({filteredHouses.length} rumah)
          </p>
        </div>
        <div className="flex gap-2">
          <div className="relative w-56">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Cari blok..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button onClick={handlePrint}>
            <Printer className="w-4 h-4" />
            Cetak Semua Stiker
          </Button>
        </div>
      </div>

      {/* Kop Dokumen Resmi saat Cetak */}
      <div className="hidden print:block">
        <DocumentHeader
          documentTitle="Stiker QR Kotak Jimpitan Rumah"
          documentSubtitle={`${filteredHouses.length} Rumah`}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 print:grid-cols-3 print:gap-3">
        {filteredHouses.map((house) => (
          <Card key={house.id} className="text-center break-inside-avoid print:shadow-none print:border-gray-300">
            <CardContent className="p-4 flex flex-col items-center">
              <div className="flex items-center gap-1.5 mb-2">
                <BrandLogo size="xs" />
                <div className="text-left leading-none">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-primary">
                    Jimpitan PATREM
                  </span>
                  <span className="block text-[8px] text-muted-foreground">
                    Bukit Tentrem
                  </span>
                </div>
              </div>
              <div className="p-2 bg-white rounded-lg border">
                <QRCodeSVG value={house.qr_token} size={110} level="M" />
              </div>
              <p className="text-lg font-extrabold mt-2">{house.block_number}</p>
              <p className="text-xs text-muted-foreground truncate w-full">{house.head_of_family}</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">{house.qr_token}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
