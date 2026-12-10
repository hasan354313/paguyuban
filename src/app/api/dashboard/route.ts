import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser } from "@/lib/server-auth";
import { syncDuesBillsForPeriods, getCurrentPeriodMonth } from "@/lib/dues-sync";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    const currentPeriod = getCurrentPeriodMonth();
    await syncDuesBillsForPeriods([currentPeriod]);

    const [
      approvedTxns,
      pendingCount,
      housesCount,
      occupiedCount,
      borrowedLoansCount,
      duesBills,
      jimpitanVerified,
      recentTxns,
      announcements,
      attendances,
      users,
      myUnpaidFines,
      activeLoans,
    ] = await Promise.all([
      prisma.cashTransaction.findMany({ where: { status: "approved" } }),
      prisma.cashTransaction.count({ where: { status: "pending" } }),
      prisma.house.count(),
      prisma.house.count({ where: { status: "occupied" } }),
      prisma.inventoryLoan.count({ where: { status: { in: ["approved", "borrowed"] } } }),
      prisma.duesBill.findMany({ orderBy: { period_month: "asc" } }),
      prisma.jimpitanSession.findMany({ where: { status: "verified" } }),
      prisma.cashTransaction.findMany({ orderBy: { created_at: "desc" }, take: 5 }),
      prisma.announcement.findMany({ orderBy: { published_at: "desc" }, take: 3 }),
      prisma.patrolAttendance.findMany({ orderBy: { patrol_date: "desc" }, take: 5 }),
      prisma.user.findMany({ select: { id: true, full_name: true } }),
      currentUser
        ? prisma.inventoryLoan.findMany({
            where: {
              borrower_id: currentUser.id,
              damage_fee: { gt: 0 },
              damage_fee_status: "unpaid",
            },
            include: { item: true },
            orderBy: { returned_at: "desc" },
          })
        : Promise.resolve([]),
      prisma.inventoryLoan.findMany({
        where: { status: { in: ["approved", "borrowed"] } },
        include: {
          item: true,
          borrower: { include: { house: true } },
        },
        orderBy: { due_date: "asc" },
      }),
    ]);

    const totalIncome = approvedTxns
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const totalExpense = approvedTxns
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + t.amount, 0);

    const latestPeriod = currentPeriod;
    const latestDues = duesBills.filter((b) => b.period_month === latestPeriod);
    const iuranLunas = latestDues.filter((b) => b.status === "paid").length;
    const iuranBelum = latestDues.filter((b) => b.status === "unpaid").length;

    const myUnpaidBills = currentUser
      ? duesBills.filter((b) => b.house_id === currentUser.house_id && b.status === "unpaid")
      : [];

    const nowDate = new Date();
    const currentYear = nowDate.getFullYear();
    const currentMonthIdx = nowDate.getMonth();
    const monthLabels = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const chartData = monthLabels.map((label, idx) => {
      const mStr = `${currentYear}-${String(idx + 1).padStart(2, "0")}`;
      const monthTxns = approvedTxns.filter((t) => t.transaction_date.startsWith(mStr));
      return {
        month: label,
        pemasukan: monthTxns.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
        pengeluaran: monthTxns.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
      };
    });

    const jimpitanMingguIni = jimpitanVerified.reduce((s, j) => s + j.total_amount, 0);

    const todayStr = new Date().toLocaleDateString("en-CA");
    const sanitizedActiveLoans = activeLoans.map((loan) => ({
      ...loan,
      borrower: loan.borrower ? sanitizeUser(loan.borrower) : undefined,
    }));
    const allOverdueLoans = sanitizedActiveLoans.filter((loan) => loan.due_date < todayStr);
    const myOverdueLoans = currentUser
      ? allOverdueLoans.filter((loan) => loan.borrower_id === currentUser.id)
      : [];
    const canMonitorOverdue = Boolean(
      currentUser && ["ketua", "wakil", "inventaris"].includes(currentUser.role)
    );
    const overdueLoans = canMonitorOverdue ? allOverdueLoans : [];

    return NextResponse.json({
      user: currentUser ? sanitizeUser(currentUser) : null,
      summary: {
        total_saldo: totalIncome - totalExpense,
        pemasukan_bulan_ini: chartData[currentMonthIdx]?.pemasukan || 0,
        pengeluaran_bulan_ini: chartData[currentMonthIdx]?.pengeluaran || 0,
        jimpitan_minggu_ini: jimpitanMingguIni,
        aset_dipinjam: borrowedLoansCount,
        total_rumah: housesCount,
        warga_aktif: occupiedCount,
        iuran_lunas_bulan_ini: iuranLunas,
        iuran_belum_bulan_ini: iuranBelum,
        pending_approvals: pendingCount,
      },
      chartYear: currentYear,
      currentPeriod,
      chartData,
      recentTransactions: recentTxns,
      announcements,
      attendances,
      users,
      myUnpaidBills,
      myUnpaidFines,
      myOverdueLoans,
      overdueLoans,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json({ error: "Gagal memuat dashboard" }, { status: 500 });
  }
}
