import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, writeAuditLog } from "@/lib/server-auth";
import { syncDuesBillsForPeriods, getRecentPeriodMonths } from "@/lib/dues-sync";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period");
    const periodsToSync =
      period && /^\d{4}-\d{2}$/.test(period)
        ? [period]
        : getRecentPeriodMonths(5);

    await syncDuesBillsForPeriods(periodsToSync);

    const [bills, houses] = await Promise.all([
      prisma.duesBill.findMany({
        include: { house: true },
        orderBy: [{ period_month: "desc" }, { house: { block_number: "asc" } }],
      }),
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
    ]);

    return NextResponse.json({ bills, houses });
  } catch (error) {
    console.error("GET /api/kas/iuran error:", error);
    return NextResponse.json({ error: "Gagal memuat data iuran" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "bendahara"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const { bill_id } = await req.json();
    const existing = await prisma.duesBill.findUnique({
      where: { id: bill_id },
      include: { house: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Tagihan tidak ditemukan" }, { status: 404 });
    }
    if (existing.status === "paid") {
      return NextResponse.json({ error: "Tagihan sudah lunas" }, { status: 400 });
    }

    const today = new Date().toISOString().split("T")[0];

    // Transaksi atomik: tandai lunas + catat ke Buku Kas Umum + Audit Log
    const updatedBill = await prisma.$transaction(async (tx) => {
      const bill = await tx.duesBill.update({
        where: { id: bill_id },
        data: {
          status: "paid",
          paid_at: new Date(),
          received_by: actor.id,
        },
        include: { house: true },
      });

      await tx.cashTransaction.create({
        data: {
          category_id: 1, // Iuran Bulanan
          type: "income",
          amount: bill.amount,
          description: `Iuran ${bill.period_month} Blok ${bill.house.block_number} (${bill.house.head_of_family}) - Kas Rp 10.000 + Kebersihan Rp 40.000`,
          status: "approved",
          reference_type: "dues",
          reference_id: bill.id,
          created_by: actor.id,
          approved_by: actor.id,
          transaction_date: today,
        },
      });

      return bill;
    });

    await writeAuditLog({
      userId: actor.id,
      action: "UPDATE",
      tableName: "dues_bills",
      recordId: updatedBill.id,
      oldValues: { status: "unpaid" },
      newValues: { status: "paid", amount: updatedBill.amount },
    });

    return NextResponse.json({ bill: updatedBill });
  } catch (error) {
    console.error("PATCH /api/kas/iuran error:", error);
    return NextResponse.json({ error: "Gagal memproses pembayaran iuran" }, { status: 500 });
  }
}
