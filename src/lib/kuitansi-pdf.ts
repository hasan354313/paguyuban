import { jsPDF } from "jspdf";
import { type KuitansiData } from "@/components/kuitansi-card";
import { APP_NAME, APP_SHORT_NAME, APP_ADDRESS, APP_LOGO_PATH } from "@/lib/constants";
import { formatCurrency, terbilangRupiah } from "@/lib/utils";

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateKwitansiPdfBlob(data: KuitansiData): Promise<Blob> {
  // Ukuran A5 Landscape (210mm x 148mm) — format standar kwitansi resmi
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a5" });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const navy: [number, number, number] = [15, 41, 66];
  const slate: [number, number, number] = [51, 65, 85];
  const lineGray: [number, number, number] = [148, 163, 184];

  // Background putih bersih
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, 148, "F");

  // Judul "Kwitansi" di kiri atas
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(...navy);
  doc.text("Kwitansi", margin, 23);

  // Logo PATREM di kanan atas
  const logoDataUrl = await loadImageAsDataUrl(APP_LOGO_PATH);
  const logoSize = 16;
  const logoX = pageW - margin - logoSize;
  const logoY = 10;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "JPEG", logoX, logoY, logoSize, logoSize);
  }

  // Nama & alamat organisasi di bawah logo (rata kanan)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text(`${APP_NAME} (${APP_SHORT_NAME})`, pageW - margin, logoY + logoSize + 4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...slate);
  doc.text(APP_ADDRESS, pageW - margin, logoY + logoSize + 7.5, { align: "right" });

  // NO & TANGGAL di tengah-kanan
  const metaRightX = logoX - 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  doc.text(`NO: ${data.receiptNumber.toUpperCase()}`, metaRightX, 17, { align: "right" });
  doc.text(`TANGGAL: ${data.receiptDate.toUpperCase()}`, metaRightX, 22, { align: "right" });

  // Tabel isi kwitansi (3 baris bergaris)
  let y = 38;
  const labelW = 42;
  const valueX = margin + labelW;
  const valueW = contentW - labelW;

  doc.setDrawColor(...lineGray);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageW - margin, y);

  // Baris 1: Telah diterima dari
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...navy);
  doc.text("Telah diterima dari", margin, y);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...slate);
  doc.text(data.receivedFromName, valueX, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(data.receivedFromAddress, valueX, y + 4.5);

  y += 9;
  doc.line(margin, y, pageW - margin, y);

  // Baris 2: Uang sejumlah
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...navy);
  doc.text("Uang sejumlah", margin, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(formatCurrency(data.amount), valueX, y);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor(...slate);
  const terbilangLines = doc.splitTextToSize(`(${terbilangRupiah(data.amount)})`, valueW);
  doc.text(terbilangLines, valueX, y + 4.8);

  y += 5 + terbilangLines.length * 4.2;
  doc.line(margin, y, pageW - margin, y);

  // Baris 3: Untuk pembayaran
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...navy);
  doc.text("Untuk pembayaran", margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...slate);
  const purposeLines = doc.splitTextToSize(data.purpose, valueW);
  doc.text(purposeLines, valueX, y);

  y += Math.max(8, purposeLines.length * 4.4 + 2);
  doc.line(margin, y, pageW - margin, y);

  // Blok tanda tangan Penerima di kanan bawah
  const sigX = pageW - margin - 52;
  const sigY = Math.max(y + 8, 98);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...slate);
  doc.text("Penerima,", sigX, sigY);

  // Cap LUNAS hijau
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.5);
  doc.roundedRect(sigX, sigY + 3.5, 18, 6.5, 1, 1);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text("LUNAS", sigX + 9, sigY + 7.8, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text(`(${data.receiverName})`, sigX, sigY + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slate);
  doc.text(data.receiverRole, sigX, sigY + 20);
  doc.text(APP_NAME, sigX, sigY + 23.5);

  return doc.output("blob");
}
