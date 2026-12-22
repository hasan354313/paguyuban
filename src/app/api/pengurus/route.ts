import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, SESSION_COOKIE_NAME } from "@/lib/server-auth";
import { signSessionToken } from "@/lib/security";
import { ROLE_QUOTAS } from "@/lib/constants";
import { makeRecordId } from "@/lib/utils";
import { type UserRole } from "@/lib/types";

export async function GET() {
  try {
    const [users, roleHistories, auditLogs] = await Promise.all([
      prisma.user.findMany({ orderBy: { full_name: "asc" }, include: { house: true } }),
      prisma.roleHistory.findMany({ orderBy: { started_at: "desc" } }),
      prisma.auditLog.findMany({ orderBy: { created_at: "desc" }, take: 100 }),
    ]);

    return NextResponse.json({
      users: users.map(sanitizeUser),
      roleHistories,
      auditLogs,
    });
  } catch (error) {
    console.error("GET /api/pengurus error:", error);
    return NextResponse.json({ error: "Gagal memuat data pengurus" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || actor.role !== "ketua") {
      return NextResponse.json({ error: "Hanya Ketua Paguyuban yang berhak mengelola jabatan" }, { status: 403 });
    }

    const body = await req.json();

    // 1. Angkat / Cabut Jabatan dengan Validasi Kuota Otomatis
    if (body.action === "assign_role" || body.action === "revoke_role") {
      const targetUserId = body.user_id as string;
      const newRole = body.action === "revoke_role" ? "warga" : (body.role as UserRole);

      const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
      if (!targetUser) {
        return NextResponse.json({ error: "Warga tidak ditemukan" }, { status: 404 });
      }

      if (newRole !== "warga") {
        const quota = ROLE_QUOTAS[newRole as Exclude<UserRole, "warga">];
        const activeCount = await prisma.user.count({
          where: { role: newRole, is_active: true },
        });
        if (activeCount >= quota) {
          return NextResponse.json(
            { error: `Kuota jabatan penuh (${activeCount}/${quota}). Cabut jabatan pengurus lama terlebih dahulu.` },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.roleHistory.updateMany({
          where: { user_id: targetUserId, ended_at: null },
          data: { ended_at: new Date() },
        });

        const u = await tx.user.update({
          where: { id: targetUserId },
          data: { role: newRole },
          include: { house: true },
        });

        if (newRole !== "warga") {
          await tx.roleHistory.create({
            data: {
              id: makeRecordId("JAB"),
              user_id: targetUserId,
              role: newRole,
              assigned_by: actor.id,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            id: makeRecordId("LOG"),
            user_id: actor.id,
            action: "TRANSFER_ROLE",
            table_name: "users",
            record_id: targetUserId,
            old_values: { role: targetUser.role },
            new_values: { role: newRole },
          },
        });

        return u;
      });

      return NextResponse.json({ user: sanitizeUser(updated) });
    }

    // 2. Transaksi Atomik Serah Terima Jabatan (Sertijab) Ketua
    if (body.action === "transfer_ketua") {
      const { target_user_id, password } = body;

      const validPassword = await bcrypt.compare(String(password), actor.password_hash);
      if (!validPassword) {
        return NextResponse.json({ error: "Password Ketua salah" }, { status: 401 });
      }

      const targetUser = await prisma.user.findUnique({ where: { id: target_user_id } });
      if (!targetUser || !targetUser.is_active) {
        return NextResponse.json({ error: "Kandidat Ketua tidak valid" }, { status: 404 });
      }

      await prisma.$transaction(async (tx) => {
        // Tutup masa jabatan Ketua lama & calon Ketua baru
        await tx.roleHistory.updateMany({
          where: { user_id: { in: [actor.id, targetUser.id] }, ended_at: null },
          data: { ended_at: new Date() },
        });

        // Turunkan Ketua lama jadi warga
        await tx.user.update({
          where: { id: actor.id },
          data: { role: "warga" },
        });

        // Naikkan Ketua baru jadi ketua
        await tx.user.update({
          where: { id: targetUser.id },
          data: { role: "ketua" },
        });

        // Catat di role_histories
        await tx.roleHistory.create({
          data: {
            id: makeRecordId("JAB"),
            user_id: targetUser.id,
            role: "ketua",
            assigned_by: actor.id,
          },
        });

        // Catat di audit_logs
        await tx.auditLog.create({
          data: {
            id: makeRecordId("LOG"),
            user_id: actor.id,
            action: "TRANSFER_ROLE",
            table_name: "users",
            record_id: targetUser.id,
            old_values: { ketua: actor.id },
            new_values: { ketua: targetUser.id },
          },
        });
      });

      const oldLeader = await prisma.user.findUnique({
        where: { id: actor.id },
        include: { house: true },
      });

      const res = NextResponse.json({
        ok: true,
        user: oldLeader ? sanitizeUser(oldLeader) : null,
      });
      // Sesi Ketua lama otomatis turun ke warga dengan token bertanda tangan valid
      if (oldLeader) {
        res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(oldLeader.id), {
          httpOnly: true,
          sameSite: "lax",
          secure: req.headers.get("x-forwarded-proto") === "https",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        });
      }
      return res;
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/pengurus error:", error);
    return NextResponse.json({ error: "Gagal memproses manajemen pengurus" }, { status: 500 });
  }
}
