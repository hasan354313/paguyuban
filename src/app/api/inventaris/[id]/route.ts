import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, writeAuditLog } from "@/lib/server-auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const item = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ error: "Aset tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ item });
  } catch (error) {
    console.error("GET /api/inventaris/[id] error:", error);
    return NextResponse.json({ error: "Gagal memuat detail aset" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    let actor = await getCurrentUser();
    if (!actor) {
      const headerUserId = req.headers.get("x-user-id");
      if (headerUserId) {
        actor = await prisma.user.findUnique({
          where: { id: headerUserId },
          include: { house: true },
        });
      }
    }

    if (!actor) {
      return NextResponse.json({ error: "Sesi belum aktif di database" }, { status: 401 });
    }

    if (!["ketua", "wakil", "inventaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Aset tidak ditemukan" }, { status: 404 });
    }

    const body = await req.json();
    const totalQty = Number(body.total_qty);
    const availableQty = Number(body.available_qty);
    const damagedQty = Number(body.damaged_qty);
    const rentalFee = Number(body.rental_fee) || 0;

    if (totalQty < 0 || availableQty < 0 || damagedQty < 0) {
      return NextResponse.json({ error: "Jumlah stok tidak boleh bernilai negatif" }, { status: 400 });
    }

    if (availableQty + damagedQty > totalQty) {
      return NextResponse.json(
        { error: "Jumlah stok tersedia + rusak tidak boleh melebihi jumlah total" },
        { status: 400 }
      );
    }

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        asset_code: String(body.asset_code).trim().toUpperCase(),
        name: String(body.name).trim(),
        total_qty: totalQty,
        available_qty: availableQty,
        damaged_qty: damagedQty,
        location: String(body.location).trim(),
        rental_fee: rentalFee,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: "UPDATE",
      tableName: "inventory_items",
      recordId: updated.id,
      oldValues: {
        asset_code: existing.asset_code,
        name: existing.name,
        total_qty: existing.total_qty,
        available_qty: existing.available_qty,
        damaged_qty: existing.damaged_qty,
        location: existing.location,
        rental_fee: existing.rental_fee,
      },
      newValues: {
        asset_code: updated.asset_code,
        name: updated.name,
        total_qty: updated.total_qty,
        available_qty: updated.available_qty,
        damaged_qty: updated.damaged_qty,
        location: updated.location,
        rental_fee: updated.rental_fee,
      },
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("PATCH /api/inventaris/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui data aset" }, { status: 500 });
  }
}
