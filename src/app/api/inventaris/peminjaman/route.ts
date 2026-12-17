import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

export async function GET() {
  try {
    const [loans, items, users] = await Promise.all([
      prisma.inventoryLoan.findMany({ orderBy: { created_at: "desc" } }),
      prisma.inventoryItem.findMany({ orderBy: { asset_code: "asc" } }),
      prisma.user.findMany({ include: { house: true } }),
    ]);

    return NextResponse.json({
      loans,
      items,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/inventaris/peminjaman error:", error);
    return NextResponse.json({ error: "Gagal memuat peminjaman" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { item_id, qty, loan_date, due_date } = await req.json();
    const reqQty = Number(qty) || 1;

    const item = await prisma.inventoryItem.findUnique({ where: { id: item_id } });
    if (!item) {
      return NextResponse.json({ error: "Aset inventaris tidak ditemukan" }, { status: 404 });
    }
    if (item.available_qty <= 0) {
      return NextResponse.json({ error: `Stok "${item.name}" sedang kosong (0 tersedia)` }, { status: 400 });
    }
    if (item.available_qty < reqQty) {
      return NextResponse.json(
        { error: `Jumlah pinjam (${reqQty}) melebihi stok yang tersedia (${item.available_qty} unit)` },
        { status: 400 }
      );
    }

    const loan = await prisma.inventoryLoan.create({
      data: {
        id: makeRecordId("LOAN", loan_date),
        item_id,
        borrower_id: actor.id,
        qty: reqQty,
        loan_date,
        due_date,
        status: "requested",
      },
    });

    return NextResponse.json({ loan });
  } catch (error) {
    console.error("POST /api/inventaris/peminjaman error:", error);
    return NextResponse.json({ error: "Gagal mengajukan peminjaman" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "inventaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Seksi Inventaris atau Ketua yang dapat memproses" }, { status: 403 });
    }

    const { loan_id, status, damage_fee, damage_fee_notes } = await req.json();
    const existing = await prisma.inventoryLoan.findUnique({
      where: { id: loan_id },
      include: { item: true, borrower: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Data peminjaman tidak ditemukan" }, { status: 404 });
    }

    const fee = Number(damage_fee) || 0;
    const today = new Date().toISOString().split("T")[0];

    const updatedLoan = await prisma.$transaction(async (tx) => {
      const loan = await tx.inventoryLoan.update({
        where: { id: loan_id },
        data: {
          status,
          handled_by: actor.id,
          returned_at: status === "returned" ? new Date() : existing.returned_at,
          damage_fee: status === "returned" ? fee : existing.damage_fee,
          damage_fee_status:
            status === "returned"
              ? fee > 0
                ? "unpaid"
                : "none"
              : existing.damage_fee_status,
          damage_fee_notes:
            status === "returned" && damage_fee_notes
              ? String(damage_fee_notes).trim()
              : existing.damage_fee_notes,
        },
      });

      // Jika disetujui/dipinjam -> kurangi stok tersedia & catat biaya sewa jika ada
      if ((status === "borrowed" || status === "approved") && existing.status === "requested") {
        await tx.inventoryItem.update({
          where: { id: existing.item_id },
          data: { available_qty: { decrement: existing.qty } },
        });

        const totalRental = existing.item.rental_fee * existing.qty;
        if (totalRental > 0) {
          await tx.cashTransaction.create({
            data: {
              id: makeRecordId("TXN", today),
              category_id: 3, // Sewa Inventaris
              type: "income",
              amount: totalRental,
              description: `Biaya sewa ${existing.item.name} (${existing.qty} unit) oleh ${existing.borrower.full_name}`,
              status: "approved",
              reference_type: "inventory_fee",
              reference_id: loan.id,
              created_by: actor.id,
              approved_by: actor.id,
              transaction_date: today,
            },
          });
        }
      }

      // Jika dikembalikan -> kembalikan stok tersedia (tagihan denda masuk ke menu Denda Peminjaman untuk diverifikasi Bendahara)
      if (status === "returned" && existing.status !== "returned") {
        await tx.inventoryItem.update({
          where: { id: existing.item_id },
          data: { available_qty: { increment: existing.qty } },
        });
      }

      return loan;
    });

    await writeAuditLog({
      userId: actor.id,
      action: "UPDATE",
      tableName: "inventory_loans",
      recordId: updatedLoan.id,
      oldValues: { status: existing.status },
      newValues: { status, damage_fee: fee },
    });

    return NextResponse.json({ loan: updatedLoan });
  } catch (error) {
    console.error("PATCH /api/inventaris/peminjaman error:", error);
    return NextResponse.json({ error: "Gagal memperbarui status peminjaman" }, { status: 500 });
  }
}
