"use client";

import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mockHouses } from "@/lib/mock-data";

export default function QRGeneratorPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredHouses = mockHouses.filter((h) => {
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
          <p className="text-sm text-muted-foreground">Cetak stiker QR unik untuk ditempel pada kotak jimpitan setiap rumah</p>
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

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 print:grid-cols-3 print:gap-3">
        {filteredHouses.map((house) => (
          <Card key={house.id} className="text-center break-inside-avoid print:shadow-none print:border-gray-300">
            <CardContent className="p-4 flex flex-col items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-primary mb-2">
                Jimpitan Paguyuban
              </span>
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
