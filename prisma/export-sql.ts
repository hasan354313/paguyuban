import fs from "fs";
import path from "path";
import { execSync } from "child_process";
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

function esc(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return String(val);
  if (typeof val === "boolean") return val ? "1" : "0";
  const str = String(val)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r");
  return `'${str}'`;
}

function toMySqlDate(iso: string | null | undefined): string {
  if (!iso) return "NULL";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "NULL";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `'${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}'`;
}

function generateDdlFromSchema(): string {
  const raw = execSync(
    "npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script",
    { cwd: process.cwd(), encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }
  );
  const startIdx = raw.indexOf("-- CreateTable");
  return startIdx >= 0 ? raw.slice(startIdx).trim() : raw.trim();
}

async function run() {
  const ddl = generateDdlFromSchema();
  const defaultHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);

  const lines: string[] = [
    "-- ============================================================================",
    "-- PAGUYUBAN DASHBOARD - MYSQL INIT & SEED SQL",
    "-- Siap import ke phpMyAdmin (cPanel) atau MySQL CLI saat deploy",
    "-- ============================================================================",
    "SET FOREIGN_KEY_CHECKS = 0;",
    "",
    ddl,
    "",
    "-- 1. Cash Categories",
  ];

  const allCategories = [...CASH_CATEGORIES.income, ...CASH_CATEGORIES.expense];
  for (const c of allCategories) {
    lines.push(
      `INSERT IGNORE INTO \`cash_categories\` (\`id\`, \`name\`, \`type\`) VALUES (${c.id}, ${esc(c.name)}, ${esc(c.type)});`
    );
  }

  lines.push("", "-- 2. Houses");
  for (const h of mockHouses) {
    const joinedAt = h.joined_at ?? "2024-06-01";
    const cleanlinessSubscribed = h.cleanliness_subscribed ?? true;
    lines.push(
      `INSERT IGNORE INTO \`houses\` (\`id\`, \`block_number\`, \`head_of_family\`, \`qr_token\`, \`status\`, \`phone_wa\`, \`patrol_group\`, \`joined_at\`, \`cleanliness_subscribed\`) VALUES (${esc(h.id)}, ${esc(h.block_number)}, ${esc(h.head_of_family)}, ${esc(h.qr_token)}, ${esc(h.status)}, ${esc(h.phone_wa || null)}, ${esc(h.patrol_group ?? null)}, ${esc(joinedAt)}, ${esc(cleanlinessSubscribed)});`
    );
  }

  lines.push("", "-- 3. Users (Password default: warga123)");
  for (const u of mockUsers) {
    lines.push(
      `INSERT IGNORE INTO \`users\` (\`id\`, \`house_id\`, \`username\`, \`full_name\`, \`email\`, \`phone_wa\`, \`password_hash\`, \`role\`, \`is_active\`, \`created_at\`) VALUES (${esc(u.id)}, ${esc(u.house_id)}, ${esc(u.username)}, ${esc(u.full_name)}, ${esc(u.email)}, ${esc(u.phone_wa)}, ${esc(defaultHash)}, ${esc(u.role)}, ${esc(u.is_active)}, ${toMySqlDate(u.created_at)});`
    );
  }

  lines.push("", "-- 4. Dues Bills");
  for (const b of mockDuesBills) {
    lines.push(
      `INSERT IGNORE INTO \`dues_bills\` (\`id\`, \`house_id\`, \`period_month\`, \`amount\`, \`kas_amount\`, \`cleanliness_amount\`, \`status\`, \`paid_at\`, \`received_by\`) VALUES (${esc(b.id)}, ${esc(b.house_id)}, ${esc(b.period_month)}, ${b.amount}, 10000, 40000, ${esc(b.status)}, ${toMySqlDate(b.paid_at)}, ${esc(b.received_by)});`
    );
  }

  lines.push("", "-- 5. Cash Transactions");
  for (const t of mockCashTransactions) {
    lines.push(
      `INSERT IGNORE INTO \`cash_transactions\` (\`id\`, \`category_id\`, \`type\`, \`amount\`, \`description\`, \`proof_image_url\`, \`status\`, \`reference_type\`, \`reference_id\`, \`created_by\`, \`approved_by\`, \`transaction_date\`) VALUES (${esc(t.id)}, ${t.category_id}, ${esc(t.type)}, ${t.amount}, ${esc(t.description)}, ${esc(t.proof_image_url)}, ${esc(t.status)}, ${esc(t.reference_type)}, ${esc(t.reference_id)}, ${esc(t.created_by)}, ${esc(t.approved_by)}, ${esc(t.transaction_date)});`
    );
  }

  lines.push("", "-- 6. Jimpitan Sessions & Logs");
  for (const s of mockJimpitanSessions) {
    lines.push(
      `INSERT IGNORE INTO \`jimpitan_sessions\` (\`id\`, \`patrol_date\`, \`closed_by\`, \`total_amount\`, \`status\`, \`verified_by\`, \`verified_at\`) VALUES (${esc(s.id)}, ${esc(s.patrol_date)}, ${esc(s.closed_by)}, ${s.total_amount}, ${esc(s.status)}, ${esc(s.verified_by)}, ${toMySqlDate(s.verified_at)});`
    );
  }
  for (const l of mockJimpitanLogs) {
    lines.push(
      `INSERT IGNORE INTO \`jimpitan_logs\` (\`id\`, \`session_id\`, \`house_id\`, \`scanned_by\`, \`amount\`, \`is_empty\`, \`scanned_at\`) VALUES (${esc(l.id)}, ${esc(l.session_id)}, ${esc(l.house_id)}, ${esc(l.scanned_by)}, ${l.amount}, ${esc(l.is_empty)}, ${toMySqlDate(l.scanned_at)});`
    );
  }

  lines.push("", "-- 7. Patrol Schedules & Attendances");
  for (const ps of mockPatrolSchedules) {
    lines.push(
      `INSERT IGNORE INTO \`patrol_schedules\` (\`id\`, \`patrol_date\`, \`user_id\`, \`created_by\`) VALUES (${esc(ps.id)}, ${esc(ps.patrol_date)}, ${esc(ps.user_id)}, ${esc(ps.created_by)});`
    );
  }
  for (const pa of mockPatrolAttendances) {
    lines.push(
      `INSERT IGNORE INTO \`patrol_attendances\` (\`id\`, \`patrol_date\`, \`user_id\`, \`status\`, \`check_in_time\`, \`notes\`, \`recorded_by\`) VALUES (${esc(pa.id)}, ${esc(pa.patrol_date)}, ${esc(pa.user_id)}, ${esc(pa.status)}, ${esc(pa.check_in_time)}, ${esc(pa.notes)}, ${esc(pa.recorded_by)});`
    );
  }

  lines.push("", "-- 8. Inventory Items & Loans");
  for (const i of mockInventoryItems) {
    lines.push(
      `INSERT IGNORE INTO \`inventory_items\` (\`id\`, \`asset_code\`, \`name\`, \`total_qty\`, \`available_qty\`, \`damaged_qty\`, \`location\`, \`rental_fee\`) VALUES (${esc(i.id)}, ${esc(i.asset_code)}, ${esc(i.name)}, ${i.total_qty}, ${i.available_qty}, ${i.damaged_qty}, ${esc(i.location)}, ${i.rental_fee});`
    );
  }
  for (const l of mockInventoryLoans) {
    lines.push(
      `INSERT IGNORE INTO \`inventory_loans\` (\`id\`, \`item_id\`, \`borrower_id\`, \`qty\`, \`loan_date\`, \`due_date\`, \`returned_at\`, \`status\`, \`damage_fee\`, \`damage_fee_status\`, \`damage_fee_notes\`, \`handled_by\`) VALUES (${esc(l.id)}, ${esc(l.item_id)}, ${esc(l.borrower_id)}, ${l.qty}, ${esc(l.loan_date)}, ${esc(l.due_date)}, ${toMySqlDate(l.returned_at)}, ${esc(l.status)}, ${l.damage_fee}, ${esc(l.damage_fee_status || "none")}, ${esc(l.damage_fee_notes || null)}, ${esc(l.handled_by)});`
    );
  }

  lines.push("", "-- 9. Announcements, Role Histories & Audit Logs");
  for (const a of mockAnnouncements) {
    lines.push(
      `INSERT IGNORE INTO \`announcements\` (\`id\`, \`title\`, \`content\`, \`created_by\`, \`approved_by\`, \`published_at\`) VALUES (${esc(a.id)}, ${esc(a.title)}, ${esc(a.content)}, ${esc(a.created_by)}, ${esc(a.approved_by)}, ${toMySqlDate(a.published_at)});`
    );
  }
  for (const r of mockRoleHistories) {
    lines.push(
      `INSERT IGNORE INTO \`role_histories\` (\`id\`, \`user_id\`, \`role\`, \`assigned_by\`, \`started_at\`, \`ended_at\`) VALUES (${esc(r.id)}, ${esc(r.user_id)}, ${esc(r.role)}, ${esc(r.assigned_by)}, ${toMySqlDate(r.started_at)}, ${toMySqlDate(r.ended_at)});`
    );
  }
  for (const al of mockAuditLogs) {
    lines.push(
      `INSERT IGNORE INTO \`audit_logs\` (\`id\`, \`user_id\`, \`action\`, \`table_name\`, \`record_id\`, \`old_values\`, \`new_values\`, \`created_at\`) VALUES (${esc(al.id)}, ${esc(al.user_id)}, ${esc(al.action)}, ${esc(al.table_name)}, ${esc(al.record_id)}, ${al.old_values ? esc(JSON.stringify(al.old_values)) : "NULL"}, ${al.new_values ? esc(JSON.stringify(al.new_values)) : "NULL"}, ${toMySqlDate(al.created_at)});`
    );
  }

  lines.push("", "SET FOREIGN_KEY_CHECKS = 1;", "");

  const outPath = path.join(process.cwd(), "prisma", "paguyuban_init.sql");
  fs.writeFileSync(outPath, lines.join("\n"), "utf-8");
  console.log(`Generated ${outPath} (${lines.length} lines)`);
}

run();
