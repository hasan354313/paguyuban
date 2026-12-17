import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

export async function GET() {
  try {
    const [loans, items, users] = await Promise.all([
      prisma.inventoryLoan.findMany({
        include: { item: true },
        orderBy: { created_at: "desc" },
      }),
      prisma.inventoryItem.findMany({ orderBy: { asset_code: "asc" } }),
      prisma.user.findMany({ include: { house: true } }),
    ]);

    return NextResponse.json({
      loans,
      items,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/inventaris/denda error:", error);
    return NextResponse.json({ error: "Gagal memuat data denda peminjaman" }, { status: 500 });
  }
}

// Catat / input denda pengembalian oleh Seksi Inventaris / Ketua / Wakil
export async function POST(req: Request) {
  try {
    let actor = await getCurrentUser();
    if (!actor) {
      const uid = req.headers.get("x-user-id");
      if (uid) {
        actor = await prisma.user.findUnique({ where: { id: uid }, include: { house: true } });
      }
    }
    if (!actor || !["ketua", "wakil", "inventaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Seksi Inventaris, Ketua, atau Wakil yang dapat mencatat denda" }, { status: 403 });
    }

    const { loan_id, damage_fee, damage_fee_notes } = await req.json();
    const fee = Number(damage_fee);
    if (!loan_id || !fee || fee <= 0) {
      return NextResponse.json({ error: "Pilih peminjaman dan masukkan nominal denda lebih dari 0" }, { status: 400 });
    }

    const existing = await prisma.inventoryLoan.findUnique({
      where: { id: loan_id },
      include: { item: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Data peminjaman tidak ditemukan" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.status !== "returned") {
        await tx.inventoryItem.update({
          where: { id: existing.item_id },
          data: { available_qty: { increment: existing.qty } },
        });
      }

      return tx.inventoryLoan.update({
        where: { id: loan_id },
        data: {
          status: "returned",
          returned_at: existing.returned_at || new Date(),
          damage_fee: fee,
          damage_fee_status: "unpaid",
          damage_fee_notes: damage_fee_notes ? String(damage_fee_notes).trim() : "Denda kerusakan / keterlambatan",
          handled_by: actor.id,
        },
        include: { item: true },
      });
    });

    await writeAuditLog({
      userId: actor.id,
      action: "UPDATE",
      tableName: "inventory_loans",
      recordId: updated.id,
      newValues: { damage_fee: fee, damage_fee_status: "unpaid", notes: updated.damage_fee_notes },
    });

    return NextResponse.json({ loan: updated });
  } catch (error) {
    console.error("POST /api/inventaris/denda error:", error);
    return NextResponse.json({ error: "Gagal mencatat denda peminjaman" }, { status: 500 });
  }
}

// Terima pembayaran denda oleh Bendahara -> otomatis masuk ke Buku Kas Umum
export async function PATCH(req: Request) {
  try {
    let actor = await getCurrentUser();
    if (!actor) {
      const uid = req.headers.get("x-user-id");
      if (uid) {
        actor = await prisma.user.findUnique({ where: { id: uid }, include: { house: true } });
      }
    }
    if (!actor || !["ketua", "bendahara"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Bendahara atau Ketua yang dapat menerima pembayaran denda ke kas" }, { status: 403 });
    }

    const { loan_id } = await req.json();
    const existing = await prisma.inventoryLoan.findUnique({
      where: { id: loan_id },
      include: { item: true, borrower: { include: { house: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Data denda tidak ditemukan" }, { status: 404 });
    }
    if (existing.damage_fee <= 0 || existing.damage_fee_status === "paid") {
      return NextResponse.json({ error: "Denda sudah dibayar atau bernilai 0" }, { status: 400 });
    }

    const today = new Date().toISOString().split("T")[0];

    const result = await prisma.$transaction(async (tx) => {
      const updatedLoan = await tx.inventoryLoan.update({
        where: { id: loan_id },
        data: {
          damage_fee_status: "paid",
          damage_fee_paid_at: new Date(),
          damage_fee_received_by: actor.id,
        },
        include: { item: true },
      });

      const cashTxn = await tx.cashTransaction.create({
        data: {
          id: makeRecordId("TXN", today),
          category_id: 4, // Denda Keterlambatan / Kerusakan
          type: "income",
          amount: existing.damage_fee,
          description: `Denda peminjaman ${existing.item.name} oleh ${existing.borrower.full_name} (${existing.borrower.house?.block_number || "-"})${existing.damage_fee_notes ? ` - ${existing.damage_fee_notes}` : ""}`,
          status: "approved",
          reference_type: "inventory_fee",
          reference_id: updatedLoan.id,
          created_by: actor.id,
          approved_by: actor.id,
          transaction_date: today,
        },
      });

      return { updatedLoan, cashTxn };
    });

    await writeAuditLog({
      userId: actor.id,
      action: "APPROVE",
      tableName: "inventory_loans",
      recordId: result.updatedLoan.id,
      oldValues: { damage_fee_status: "unpaid" },
      newValues: { damage_fee_status: "paid", cash_transaction_id: result.cashTxn.id },
    });

    return NextResponse.json({ loan: result.updatedLoan, transaction: result.cashTxn });
  } catch (error) {
    console.error("PATCH /api/inventaris/denda error:", error);
    return NextResponse.json({ error: "Gagal memverifikasi penerimaan denda" }, { status: 500 });
  }
}
