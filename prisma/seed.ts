import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  mockHouses,
  mockUsers,
  mockDuesBills,
  mockCashTransactions,
  mockJimpitanSessions,
  mockJimpitanLogs,
  mockPatrolSchedules,
  mockPatrolAttendances,
  mockInventoryItems,
  mockInventoryLoans,
  mockAnnouncements,
  mockAuditLogs,
  mockRoleHistories,
} from "../src/lib/mock-data";
import { CASH_CATEGORIES, DEFAULT_WARGA_PASSWORD } from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database Paguyuban...");

  const defaultHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);

  // 1. Cash Categories
  const allCategories = [...CASH_CATEGORIES.income, ...CASH_CATEGORIES.expense];
  for (const cat of allCategories) {
    await prisma.cashCategory.upsert({
      where: { id: cat.id },
      update: { name: cat.name, type: cat.type },
      create: { id: cat.id, name: cat.name, type: cat.type },
    });
  }

  // 2. Houses
  for (const h of mockHouses) {
    await prisma.house.upsert({
      where: { id: h.id },
      update: {
        block_number: h.block_number,
        head_of_family: h.head_of_family,
        qr_token: h.qr_token,
        status: h.status,
        phone_wa: h.phone_wa || null,
        patrol_group: h.patrol_group ?? null,
      },
      create: {
        id: h.id,
        block_number: h.block_number,
        head_of_family: h.head_of_family,
        qr_token: h.qr_token,
        status: h.status,
        phone_wa: h.phone_wa || null,
        patrol_group: h.patrol_group ?? null,
      },
    });
  }

  // 3. Users
  for (const u of mockUsers) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        username: u.username,
        full_name: u.full_name,
        email: u.email,
        phone_wa: u.phone_wa,
        role: u.role,
        is_active: u.is_active,
      },
      create: {
        id: u.id,
        house_id: u.house_id,
        username: u.username,
        full_name: u.full_name,
        email: u.email,
        phone_wa: u.phone_wa,
        password_hash: defaultHash,
        role: u.role,
        is_active: u.is_active,
      },
    });
  }

  // 4. Dues Bills
  for (const bill of mockDuesBills) {
    await prisma.duesBill.upsert({
      where: {
        house_id_period_month: {
          house_id: bill.house_id,
          period_month: bill.period_month,
        },
      },
      update: {},
      create: {
        id: bill.id,
        house_id: bill.house_id,
        period_month: bill.period_month,
        amount: bill.amount,
        kas_amount: 10000,
        cleanliness_amount: 40000,
        status: bill.status,
        paid_at: bill.paid_at ? new Date(bill.paid_at) : null,
        received_by: bill.received_by,
      },
    });
  }

  // 5. Cash Transactions
  for (const txn of mockCashTransactions) {
    await prisma.cashTransaction.upsert({
      where: { id: txn.id },
      update: {},
      create: {
        id: txn.id,
        category_id: txn.category_id,
        type: txn.type,
        amount: txn.amount,
        description: txn.description,
        proof_image_url: txn.proof_image_url,
        status: txn.status,
        reference_type: txn.reference_type,
        reference_id: txn.reference_id,
        created_by: txn.created_by,
        approved_by: txn.approved_by,
        transaction_date: txn.transaction_date,
      },
    });
  }

  // 6. Jimpitan Sessions & Logs
  for (const s of mockJimpitanSessions) {
    await prisma.jimpitanSession.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        patrol_date: s.patrol_date,
        closed_by: s.closed_by,
        total_amount: s.total_amount,
        status: s.status,
        verified_by: s.verified_by,
        verified_at: s.verified_at ? new Date(s.verified_at) : null,
      },
    });
  }

  for (const log of mockJimpitanLogs) {
    await prisma.jimpitanLog.upsert({
      where: {
        session_id_house_id: {
          session_id: log.session_id,
          house_id: log.house_id,
        },
      },
      update: {},
      create: {
        id: log.id,
        session_id: log.session_id,
        house_id: log.house_id,
        scanned_by: log.scanned_by,
        amount: log.amount,
        is_empty: log.is_empty,
        scanned_at: new Date(log.scanned_at),
      },
    });
  }

  // 7. Patrol Schedules & Attendances
  for (const ps of mockPatrolSchedules) {
    await prisma.patrolSchedule.upsert({
      where: {
        patrol_date_user_id: {
          patrol_date: ps.patrol_date,
          user_id: ps.user_id,
        },
      },
      update: {},
      create: {
        id: ps.id,
        patrol_date: ps.patrol_date,
        user_id: ps.user_id,
        created_by: ps.created_by,
      },
    });
  }

  for (const pa of mockPatrolAttendances) {
    await prisma.patrolAttendance.upsert({
      where: {
        patrol_date_user_id: {
          patrol_date: pa.patrol_date,
          user_id: pa.user_id,
        },
      },
      update: {},
      create: {
        id: pa.id,
        patrol_date: pa.patrol_date,
        user_id: pa.user_id,
        status: pa.status,
        check_in_time: pa.check_in_time,
        notes: pa.notes,
        recorded_by: pa.recorded_by,
      },
    });
  }

  // 8. Inventory Items & Loans
  for (const item of mockInventoryItems) {
    await prisma.inventoryItem.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        asset_code: item.asset_code,
        name: item.name,
        total_qty: item.total_qty,
        available_qty: item.available_qty,
        damaged_qty: item.damaged_qty,
        location: item.location,
        rental_fee: item.rental_fee,
      },
    });
  }

  for (const loan of mockInventoryLoans) {
    await prisma.inventoryLoan.upsert({
      where: { id: loan.id },
      update: {},
      create: {
        id: loan.id,
        item_id: loan.item_id,
        borrower_id: loan.borrower_id,
        qty: loan.qty,
        loan_date: loan.loan_date,
        due_date: loan.due_date,
        returned_at: loan.returned_at ? new Date(loan.returned_at) : null,
        status: loan.status,
        damage_fee: loan.damage_fee,
        handled_by: loan.handled_by,
      },
    });
  }

  // 9. Announcements, Role Histories & Audit Logs
  for (const ann of mockAnnouncements) {
    await prisma.announcement.upsert({
      where: { id: ann.id },
      update: {},
      create: {
        id: ann.id,
        title: ann.title,
        content: ann.content,
        created_by: ann.created_by,
        approved_by: ann.approved_by,
        published_at: new Date(ann.published_at),
      },
    });
  }

  for (const rh of mockRoleHistories) {
    await prisma.roleHistory.upsert({
      where: { id: rh.id },
      update: {},
      create: {
        id: rh.id,
        user_id: rh.user_id,
        role: rh.role,
        assigned_by: rh.assigned_by,
        started_at: new Date(rh.started_at),
        ended_at: rh.ended_at ? new Date(rh.ended_at) : null,
      },
    });
  }

  for (const al of mockAuditLogs) {
    await prisma.auditLog.upsert({
      where: { id: al.id },
      update: {},
      create: {
        id: al.id,
        user_id: al.user_id,
        action: al.action,
        table_name: al.table_name,
        record_id: al.record_id,
        old_values: al.old_values ? (al.old_values as object) : undefined,
        new_values: al.new_values ? (al.new_values as object) : undefined,
        created_at: new Date(al.created_at),
      },
    });
  }

  console.log("Seeding database selesai!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
