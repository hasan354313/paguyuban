import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, writeAuditLog } from "@/lib/server-auth";

export async function GET() {
  try {
    const items = await prisma.inventoryItem.findMany({
      orderBy: { asset_code: "asc" },
    });
    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/inventaris error:", error);
    return NextResponse.json({ error: "Gagal memuat katalog inventaris" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "inventaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { asset_code, name, total_qty, location, rental_fee } = await req.json();
    const qty = Number(total_qty) || 1;
    const fee = Number(rental_fee) || 0;

    const item = await prisma.inventoryItem.create({
      data: {
        asset_code: String(asset_code).trim().toUpperCase(),
        name: String(name).trim(),
        total_qty: qty,
        available_qty: qty,
        damaged_qty: 0,
        location: String(location).trim(),
        rental_fee: fee,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: "CREATE",
      tableName: "inventory_items",
      recordId: item.id,
      newValues: { asset_code: item.asset_code, name: item.name, total_qty: qty },
    });

    return NextResponse.json({ item });
  } catch (error) {
    console.error("POST /api/inventaris error:", error);
    return NextResponse.json({ error: "Gagal menambah aset (kode aset mungkin sudah ada)" }, { status: 400 });
  }
}
