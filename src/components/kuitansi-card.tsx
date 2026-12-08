import React from "react";
import { APP_NAME, APP_SHORT_NAME, APP_ADDRESS } from "@/lib/constants";
import { BrandLogo } from "@/components/brand-logo";
import { formatCurrency, terbilangRupiah } from "@/lib/utils";

export interface KuitansiData {
  receiptNumber: string;
  receiptDate: string;
  receivedFromName: string;
  receivedFromAddress: string;
  amount: number;
  purpose: string;
  receiverName: string;
  receiverRole: string;
}

export function KuitansiCard({ data }: { data: KuitansiData }) {
  return (
    <div className="bg-white text-slate-900 rounded-xl border border-slate-300 shadow-sm p-6 sm:p-10 print:shadow-none print:border-slate-400 print:rounded-none">
      {/* Header: Title + Receipt Meta + Logo & Org */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6">
        <div>
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0f2942]">
            Kwitansi
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start gap-6 sm:gap-8">
          <div className="text-left sm:text-right text-xs sm:text-sm font-bold tracking-wide text-[#0f2942] space-y-1 pt-1">
            <p className="uppercase">NO: {data.receiptNumber}</p>
            <p className="uppercase">TANGGAL: {data.receiptDate}</p>
          </div>

          <div className="flex flex-col items-start sm:items-end text-left sm:text-right shrink-0">
            <BrandLogo size="lg" className="border-slate-300" />
            <p className="text-[11px] font-bold text-[#0f2942] mt-2 leading-tight">
              {APP_NAME} ({APP_SHORT_NAME})
            </p>
            <p className="text-[10px] text-slate-600 leading-tight max-w-[180px]">
              {APP_ADDRESS}
            </p>
          </div>
        </div>
      </div>

      {/* Table-like Body Rows */}
      <div className="border-t border-b border-slate-400 divide-y divide-slate-400 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 py-3.5">
          <div className="sm:col-span-3 font-bold text-[#0f2942]">
            Telah diterima dari
          </div>
          <div className="sm:col-span-9 text-slate-800">
            <p className="font-semibold">{data.receivedFromName}</p>
            <p className="text-xs sm:text-sm text-slate-600">{data.receivedFromAddress}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 py-3.5">
          <div className="sm:col-span-3 font-bold text-[#0f2942]">
            Uang sejumlah
          </div>
          <div className="sm:col-span-9 text-slate-800">
            <p className="font-bold text-base text-[#0f2942]">
              {formatCurrency(data.amount)}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 italic">
              ({terbilangRupiah(data.amount)})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 py-3.5">
          <div className="sm:col-span-3 font-bold text-[#0f2942]">
            Untuk pembayaran
          </div>
          <div className="sm:col-span-9 text-slate-800 leading-relaxed">
            {data.purpose}
          </div>
        </div>
      </div>

      {/* Footer Signature */}
      <div className="flex justify-end pt-8">
        <div className="w-56 text-left text-xs sm:text-sm text-slate-800">
          <p>Penerima,</p>
          <div className="h-16 flex items-center">
            <span className="inline-block border-2 border-green-600/70 text-green-700 text-[10px] font-extrabold tracking-widest uppercase px-2.5 py-0.5 rounded -rotate-6 select-none">
              LUNAS
            </span>
          </div>
          <p className="font-bold text-[#0f2942]">({data.receiverName})</p>
          <p className="text-xs text-slate-600">{data.receiverRole}</p>
          <p className="text-xs text-slate-600">{APP_NAME}</p>
        </div>
      </div>
    </div>
  );
}
