import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { EXPENSE_APPROVAL_THRESHOLD } from "@/lib/constants";
import { makeRecordId } from "@/lib/utils";
import { isSafeImageUrl } from "@/lib/security";

export async function GET() {
  try {
    const [transactions, users] = await Promise.all([
      prisma.cashTransaction.findMany({
        orderBy: [{ transaction_date: "desc" }, { created_at: "desc" }],
      }),
      prisma.user.findMany({ include: { house: true } }),
    ]);

    return NextResponse.json({
      transactions,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/kas/transaksi error:", error);
    return NextResponse.json({ error: "Gagal memuat transaksi kas" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "bendahara"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const body = await req.json();
    const { category_id, type, amount, description, proof_image_url, transaction_date } = body;

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0 || !description) {
      return NextResponse.json({ error: "Nominal dan keterangan wajib diisi" }, { status: 400 });
    }

    if (type === "expense" && !proof_image_url) {
      return NextResponse.json({ error: "Pengeluaran wajib melampirkan nota/struk" }, { status: 400 });
    }

    if (proof_image_url && !isSafeImageUrl(String(proof_image_url))) {
      return NextResponse.json({ error: "URL atau format gambar nota tidak valid/tidak aman" }, { status: 400 });
    }

    const needsApproval = type === "expense" && numAmount > EXPENSE_APPROVAL_THRESHOLD;

    const created = await prisma.cashTransaction.create({
      data: {
        id: makeRecordId("txn"),
        category_id: Number(category_id),
        type,
        amount: numAmount,
        description: String(description).trim(),
        proof_image_url: proof_image_url || null,
        status: needsApproval ? "pending" : "approved",
        reference_type: "manual",
        created_by: actor.id,
        approved_by: needsApproval ? null : actor.id,
        transaction_date: transaction_date || new Date().toISOString().split("T")[0],
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: "CREATE",
      tableName: "cash_transactions",
      recordId: created.id,
      newValues: { type, amount: numAmount, status: created.status, description },
    });

    return NextResponse.json({ transaction: created });
  } catch (error) {
    console.error("POST /api/kas/transaksi error:", error);
    return NextResponse.json({ error: "Gagal menyimpan transaksi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "wakil"].includes(actor.role)) {
      return NextResponse.json({ error: "Hanya Ketua atau Wakil yang dapat menyetujui" }, { status: 403 });
    }

    const { id, status } = await req.json();
    if (!["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Status tidak valid" }, { status: 400 });
    }

    const updated = await prisma.cashTransaction.update({
      where: { id },
      data: {
        status,
        approved_by: actor.id,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      action: status === "approved" ? "APPROVE" : "REJECT",
      tableName: "cash_transactions",
      recordId: updated.id,
      oldValues: { status: "pending" },
      newValues: { status },
    });

    return NextResponse.json({ transaction: updated });
  } catch (error) {
    console.error("PATCH /api/kas/transaksi error:", error);
    return NextResponse.json({ error: "Gagal memproses persetujuan" }, { status: 500 });
  }
}
