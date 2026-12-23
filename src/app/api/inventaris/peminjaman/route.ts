import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLE_PERMISSIONS } from "@/lib/constants";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { makeRecordId } from "@/lib/utils";

function validateLoanHistoryDeletable(loan: {
  status: string;
  damage_fee: number;
  damage_fee_status: string;
}): string | null {
  if (loan.status !== "returned" && loan.status !== "rejected") {
    return "Hanya riwayat peminjaman yang sudah dikembalikan atau ditolak yang dapat dihapus.";
  }
  if (loan.damage_fee > 0 && loan.damage_fee_status === "unpaid") {
    return "Riwayat dengan denda kerusakan belum lunas tidak dapat dihapus. Lunasi denda di Bendahara terlebih dahulu.";
  }
  return null;
}

function getInventoryLoanErrorResponse(error: unknown, fallbackMessage: string) {
  const code = (error as { code?: string })?.code;
  const msg = error instanceof Error ? error.message : String(error);

  if (code === "P1001" || msg.includes("Can't reach database server") || msg.includes("Server has closed the connection")) {
    return NextResponse.json(
      { error: "Database MySQL belum aktif/terhubung (localhost:3306). Pastikan layanan MySQL/XAMPP berjalan." },
      { status: 503 }
    );
  }
  if (code === "P2022" || code === "P2021") {
    return NextResponse.json(
      { error: `Struktur tabel database belum sinkron (${code}). Jalankan prisma db push / restart server.` },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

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
    return getInventoryLoanErrorResponse(error, "Gagal memuat peminjaman");
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { item_id, qty, loan_date, due_date } = await req.json();
    const reqQty = Number(qty);
    const cleanLoanDate = String(loan_date || "").trim();
    const cleanDueDate = String(due_date || "").trim();

    if (!item_id) {
      return NextResponse.json({ error: "Barang inventaris wajib dipilih" }, { status: 400 });
    }
    if (!Number.isInteger(reqQty) || reqQty <= 0) {
      return NextResponse.json({ error: "Jumlah pinjam harus bilangan bulat minimal 1 unit" }, { status: 400 });
    }
    if (!cleanLoanDate || !cleanDueDate) {
      return NextResponse.json({ error: "Tanggal pinjam dan estimasi kembali wajib diisi" }, { status: 400 });
    }
    if (cleanDueDate < cleanLoanDate) {
      return NextResponse.json({ error: "Estimasi kembali tidak boleh lebih awal dari tanggal pinjam" }, { status: 400 });
    }

    const item = await prisma.inventoryItem.findUnique({ where: { id: String(item_id) } });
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
        id: makeRecordId("LOAN", cleanLoanDate),
        item_id: item.id,
        borrower_id: actor.id,
        qty: reqQty,
        loan_date: cleanLoanDate,
        due_date: cleanDueDate,
        status: "requested",
      },
    });

    return NextResponse.json({ loan });
  } catch (error) {
    console.error("POST /api/inventaris/peminjaman error:", error);
    return getInventoryLoanErrorResponse(error, "Gagal mengajukan peminjaman");
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Sesi belum aktif. Silakan login kembali." }, { status: 401 });
    }

    const body = await req.json();
    const { action, loan_id, status, damage_fee, damage_fee_notes } = body;

    if (!loan_id) {
      return NextResponse.json({ error: "ID peminjaman wajib diisi" }, { status: 400 });
    }

    const existing = await prisma.inventoryLoan.findUnique({
      where: { id: loan_id },
      include: { item: true, borrower: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Data peminjaman tidak ditemukan" }, { status: 404 });
    }

    // 1. Seksi Inventaris mengajukan penghapusan riwayat peminjaman (menunggu persetujuan Ketua)
    if (action === "request_delete") {
      if (actor.role !== "inventaris") {
        return NextResponse.json(
          { error: "Pengajuan penghapusan riwayat peminjaman khusus dilakukan oleh Seksi Inventaris." },
          { status: 403 }
        );
      }
      const blockReason = validateLoanHistoryDeletable(existing);
      if (blockReason) {
        return NextResponse.json({ error: blockReason }, { status: 400 });
      }
      if (existing.delete_request_status === "pending") {
        return NextResponse.json(
          { error: "Permintaan hapus untuk riwayat ini sudah diajukan dan menunggu persetujuan Ketua." },
          { status: 400 }
        );
      }

      const updated = await prisma.inventoryLoan.update({
        where: { id: existing.id },
        data: {
          delete_request_status: "pending",
          delete_requested_by: actor.id,
          delete_requested_at: new Date(),
          delete_rejected_by: null,
          delete_rejected_at: null,
        },
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "UPDATE",
          tableName: "inventory_loans",
          recordId: existing.id,
          oldValues: { delete_request_status: existing.delete_request_status },
          newValues: { delete_request_status: "pending", requested_by: actor.id },
        });
      } catch (auditErr) {
        console.warn("Audit log warning (request_delete):", auditErr);
      }

      return NextResponse.json({ loan: updated });
    }

    // 2. Ketua Paguyuban menyetujui penghapusan riwayat peminjaman dari Seksi Inventaris
    if (action === "approve_delete") {
      if (!ROLE_PERMISSIONS[actor.role]?.inventaris.approve_delete) {
        return NextResponse.json(
          { error: "Hanya Ketua Paguyuban yang berhak menyetujui penghapusan riwayat peminjaman." },
          { status: 403 }
        );
      }
      if (existing.delete_request_status !== "pending") {
        return NextResponse.json(
          { error: "Riwayat ini belum memiliki pengajuan hapus dari Seksi Inventaris." },
          { status: 400 }
        );
      }
      const blockReason = validateLoanHistoryDeletable(existing);
      if (blockReason) {
        return NextResponse.json({ error: blockReason }, { status: 400 });
      }

      await prisma.inventoryLoan.delete({ where: { id: existing.id } });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "DELETE",
          tableName: "inventory_loans",
          recordId: existing.id,
          oldValues: {
            item_id: existing.item_id,
            item_name: existing.item.name,
            borrower_id: existing.borrower_id,
            borrower_name: existing.borrower.full_name,
            qty: existing.qty,
            loan_date: existing.loan_date,
            due_date: existing.due_date,
            status: existing.status,
            damage_fee: existing.damage_fee,
            delete_requested_by: existing.delete_requested_by,
            approved_by: actor.id,
          },
        });
      } catch (auditErr) {
        console.warn("Audit log warning (approve_delete):", auditErr);
      }

      return NextResponse.json({ ok: true, deletedLoanId: existing.id });
    }

    // 3. Ketua Paguyuban menolak pengajuan penghapusan riwayat peminjaman
    if (action === "reject_delete") {
      if (!ROLE_PERMISSIONS[actor.role]?.inventaris.approve_delete) {
        return NextResponse.json(
          { error: "Hanya Ketua Paguyuban yang berhak menolak pengajuan penghapusan." },
          { status: 403 }
        );
      }
      if (existing.delete_request_status !== "pending") {
        return NextResponse.json(
          { error: "Tidak ada pengajuan penghapusan yang menunggu persetujuan pada riwayat ini." },
          { status: 400 }
        );
      }

      const updated = await prisma.inventoryLoan.update({
        where: { id: existing.id },
        data: {
          delete_request_status: "rejected",
          delete_rejected_by: actor.id,
          delete_rejected_at: new Date(),
        },
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "REJECT",
          tableName: "inventory_loans",
          recordId: existing.id,
          oldValues: { delete_request_status: existing.delete_request_status },
          newValues: { delete_request_status: "rejected", rejected_by: actor.id },
        });
      } catch (auditErr) {
        console.warn("Audit log warning (reject_delete):", auditErr);
      }

      return NextResponse.json({ loan: updated });
    }

    if (!["ketua", "inventaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Seksi Inventaris atau Ketua yang dapat memproses" }, { status: 403 });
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

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "UPDATE",
        tableName: "inventory_loans",
        recordId: updatedLoan.id,
        oldValues: { status: existing.status },
        newValues: { status, damage_fee: fee },
      });
    } catch (auditErr) {
      console.warn("Audit log warning (update loan):", auditErr);
    }

    return NextResponse.json({ loan: updatedLoan });
  } catch (error) {
    console.error("PATCH /api/inventaris/peminjaman error:", error);
    return getInventoryLoanErrorResponse(error, "Gagal memperbarui status peminjaman");
  }
}
