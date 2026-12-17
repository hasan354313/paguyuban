import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, writeAuditLog } from "@/lib/server-auth";
import { syncDuesBillsForPeriods, getRecentPeriodMonths } from "@/lib/dues-sync";
import { calculateDuesAmounts } from "@/lib/constants";
import { makeRecordId } from "@/lib/utils";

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

    const body = await req.json();

    // Action 1: Ubah status langganan kebersihan rumah & sinkronkan tagihan belum lunas
    if (body.action === "toggle_cleanliness") {
      const { house_id, cleanliness_subscribed } = body as {
        house_id?: string;
        cleanliness_subscribed?: boolean;
      };
      if (!house_id || typeof cleanliness_subscribed !== "boolean") {
        return NextResponse.json(
          { error: "ID rumah dan status langganan kebersihan wajib diisi" },
          { status: 400 }
        );
      }

      const existingHouse = await prisma.house.findUnique({ where: { id: house_id } });
      if (!existingHouse) {
        return NextResponse.json({ error: "Rumah tidak ditemukan" }, { status: 404 });
      }

      const dues = calculateDuesAmounts(cleanliness_subscribed);

      const result = await prisma.$transaction(async (tx) => {
        const updatedHouse = await tx.house.update({
          where: { id: house_id },
          data: { cleanliness_subscribed },
        });

        await tx.duesBill.updateMany({
          where: {
            house_id,
            status: "unpaid",
          },
          data: {
            kas_amount: dues.kas_amount,
            cleanliness_amount: dues.cleanliness_amount,
            amount: dues.amount,
          },
        });

        const updatedBills = await tx.duesBill.findMany({
          where: { house_id },
          include: { house: true },
        });

        return { updatedHouse, updatedBills };
      });

      await writeAuditLog({
        userId: actor.id,
        action: "UPDATE",
        tableName: "houses",
        recordId: result.updatedHouse.id,
        oldValues: { cleanliness_subscribed: existingHouse.cleanliness_subscribed },
        newValues: { cleanliness_subscribed },
      });

      return NextResponse.json({
        house: result.updatedHouse,
        bills: result.updatedBills,
      });
    }

    const { bill_id } = body;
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

      const kasDescription =
        bill.cleanliness_amount > 0
          ? `Iuran ${bill.period_month} Blok ${bill.house.block_number} (${bill.house.head_of_family}) - Kas Rp ${bill.kas_amount.toLocaleString("id-ID")} + Kebersihan Rp ${bill.cleanliness_amount.toLocaleString("id-ID")}`
          : `Iuran Wajib ${bill.period_month} Blok ${bill.house.block_number} (${bill.house.head_of_family}) - Kas Warga Rp ${bill.kas_amount.toLocaleString("id-ID")} (Tidak Langganan Kebersihan)`;

      await tx.cashTransaction.create({
        data: {
          id: makeRecordId("TXN", today),
          category_id: 1, // Iuran Bulanan
          type: "income",
          amount: bill.amount,
          description: kasDescription,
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
