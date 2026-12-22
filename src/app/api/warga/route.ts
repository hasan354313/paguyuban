import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { DEFAULT_WARGA_PASSWORD, calculateDuesAmounts } from "@/lib/constants";
import { makeHouseId, makeUserId, makeDuesId, generateQrToken, formatBlockNumber } from "@/lib/utils";
import { resolveUniqueUsername, syncHouseIdentityInMeetings } from "@/lib/identity-sync";
import { getCurrentPeriodMonth, getPeriodMonthsRange } from "@/lib/dues-sync";
import { syncHousePatrolSchedules } from "@/lib/patrol-sync";
import { type HouseStatus, type PatrolDay } from "@/lib/types";

export async function GET() {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [houses, users] = await Promise.all([
      prisma.house.findMany({ orderBy: { block_number: "asc" } }),
      prisma.user.findMany({ orderBy: { created_at: "desc" }, include: { house: true } }),
    ]);

    return NextResponse.json({
      houses,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    console.error("GET /api/warga error:", error);
    return NextResponse.json({ error: "Gagal memuat data warga" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "sekretaris"].includes(actor.role)) {
      return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
    }

    const body = await req.json();
    const {
      blok,
      house_number,
      block_number,
      head_of_family,
      phone_wa,
      status,
      patrol_group,
      joined_at,
      email,
      cleanliness_subscribed,
      create_account,
    } = body;

    const isCleanlinessSubscribed = cleanliness_subscribed !== false;

    if (blok !== undefined && house_number !== undefined && /[^0-9]/.test(String(house_number).trim())) {
      return NextResponse.json({ error: "No. Rumah hanya boleh berupa angka" }, { status: 400 });
    }

    const cleanBlock =
      blok && house_number
        ? formatBlockNumber(String(blok), String(house_number))
        : String(block_number || "").trim().toUpperCase();
    const cleanName = String(head_of_family || "").trim();
    const cleanJoinedAt =
      joined_at && /^\d{4}-\d{2}-\d{2}$/.test(String(joined_at).trim())
        ? String(joined_at).trim()
        : new Date().toLocaleDateString("en-CA");

    if (!cleanBlock || !cleanName) {
      return NextResponse.json({ error: "Blok, No. Rumah (angka), dan nama kepala keluarga wajib diisi" }, { status: 400 });
    }
    if (cleanBlock.length > 20) {
      return NextResponse.json({ error: "Kombinasi Blok dan No. Rumah maksimal 20 karakter" }, { status: 400 });
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : "";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (create_account && actor.role === "ketua") {
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        return NextResponse.json(
          { error: "Alamat email aktif wajib diisi dengan format yang benar (digunakan untuk OTP reset password)." },
          { status: 400 }
        );
      }
      const existingEmailUser = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (existingEmailUser) {
        return NextResponse.json(
          { error: "Alamat email tersebut sudah terdaftar pada akun lain." },
          { status: 400 }
        );
      }
    } else if (cleanEmail && !emailRegex.test(cleanEmail)) {
      return NextResponse.json({ error: "Format alamat email tidak valid" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const houseCount = await tx.house.count();
      let numericCode = 1000 + houseCount;
      let qrToken = generateQrToken(cleanBlock, numericCode);
      while (await tx.house.findUnique({ where: { qr_token: qrToken } })) {
        numericCode += 1;
        qrToken = generateQrToken(cleanBlock, numericCode);
      }

      const houseId = makeHouseId(cleanBlock);
      const newHouse = await tx.house.create({
        data: {
          id: houseId,
          block_number: cleanBlock,
          head_of_family: cleanName,
          phone_wa: phone_wa ? String(phone_wa).trim() : null,
          status: (status as HouseStatus) || "occupied",
          patrol_group: patrol_group && patrol_group !== "unassigned" ? (patrol_group as PatrolDay) : null,
          joined_at: cleanJoinedAt,
          cleanliness_subscribed: isCleanlinessSubscribed,
          qr_token: qrToken,
        },
      });

      // Buat tagihan iuran otomatis mulai dari bulan bergabung hingga bulan berjalan jika rumah dihuni
      if (newHouse.status === "occupied") {
        const joinedMonth = cleanJoinedAt.slice(0, 7);
        const currentPeriod = getCurrentPeriodMonth();
        const periodsToCreate = getPeriodMonthsRange(joinedMonth, currentPeriod);
        const dues = calculateDuesAmounts(isCleanlinessSubscribed);
        if (periodsToCreate.length > 0) {
          await tx.duesBill.createMany({
            data: periodsToCreate.map((period) => ({
              id: makeDuesId(cleanBlock, period),
              house_id: newHouse.id,
              period_month: period,
              amount: dues.amount,
              kas_amount: dues.kas_amount,
              cleanliness_amount: dues.cleanliness_amount,
              status: "unpaid" as const,
            })),
            skipDuplicates: true,
          });
        }
      }

      let createdUser = null;
      if (create_account && actor.role === "ketua") {
        const username = await resolveUniqueUsername(tx, cleanName, cleanBlock);
        const passwordHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);
        const userId = makeUserId(cleanBlock, 1);
        createdUser = await tx.user.create({
          data: {
            id: userId,
            house_id: newHouse.id,
            username,
            full_name: cleanName,
            email: cleanEmail,
            phone_wa: phone_wa ? String(phone_wa).trim() : `08${Date.now().toString().slice(-10)}`,
            password_hash: passwordHash,
            role: "warga",
            is_active: true,
          },
        });
      }

      if (newHouse.status === "occupied" && newHouse.patrol_group) {
        await syncHousePatrolSchedules(tx, {
          houseId: newHouse.id,
          patrolGroup: newHouse.patrol_group as PatrolDay,
          isOccupied: true,
          actorId: actor.id,
        });
      }

      return { newHouse, createdUser };
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "CREATE",
        tableName: "houses",
        recordId: result.newHouse.id,
        newValues: { block_number: cleanBlock, head_of_family: cleanName },
      });
    } catch (auditErr) {
      console.warn("Audit log warning:", auditErr);
    }

    return NextResponse.json({
      house: result.newHouse,
      user: result.createdUser ? sanitizeUser(result.createdUser) : null,
      defaultPassword: result.createdUser ? DEFAULT_WARGA_PASSWORD : null,
    });
  } catch (error: unknown) {
    console.error("POST /api/warga error:", error);
    const prismaCode = (error as { code?: string })?.code;
    const errMsg = error instanceof Error ? error.message : String(error);
    if (prismaCode === "P2002") {
      return NextResponse.json(
        { error: "Blok rumah, username, email, atau nomor WhatsApp sudah terdaftar di database" },
        { status: 400 }
      );
    }
    if (prismaCode === "P1001") {
      return NextResponse.json(
        { error: "Tidak dapat terhubung ke server database MySQL (P1001)" },
        { status: 500 }
      );
    }
    if (prismaCode === "P2021" || prismaCode === "P2022") {
      return NextResponse.json(
        { error: `Struktur tabel database belum sinkron (${prismaCode}). Jalankan prisma db push / import paguyuban_init.sql` },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: `Gagal menyimpan data warga ke database: ${errMsg.split("\n").pop() || errMsg}` },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    // Action 1: Update grup ronda mingguan
    if (body.action === "update_patrol_group") {
      if (!["ketua", "sekretaris"].includes(actor.role)) {
        return NextResponse.json({ error: "Tidak memiliki hak akses" }, { status: 403 });
      }
      const existingHouse = await prisma.house.findUnique({ where: { id: body.house_id } });
      const newGroup =
        body.patrol_group && body.patrol_group !== "unassigned"
          ? (body.patrol_group as PatrolDay)
          : null;

      const updated = await prisma.$transaction(async (tx) => {
        const h = await tx.house.update({
          where: { id: body.house_id },
          data: { patrol_group: newGroup },
        });
        await syncHousePatrolSchedules(tx, {
          houseId: h.id,
          patrolGroup: newGroup,
          previousPatrolGroup: (existingHouse?.patrol_group as PatrolDay | null) ?? null,
          isOccupied: h.status === "occupied",
          actorId: actor.id,
        });
        return h;
      });
      return NextResponse.json({ house: updated });
    }

    // Action 2: Edit data warga / rumah (Khusus Ketua)
    if (body.action === "update_house") {
      if (actor.role !== "ketua") {
        return NextResponse.json({ error: "Hanya Ketua Paguyuban yang berhak mengedit data warga" }, { status: 403 });
      }
      const existingHouse = await prisma.house.findUnique({ where: { id: body.house_id } });
      if (!existingHouse) {
        return NextResponse.json({ error: "Data rumah/warga tidak ditemukan" }, { status: 404 });
      }

      if (body.blok !== undefined && body.house_number !== undefined && /[^0-9]/.test(String(body.house_number).trim())) {
        return NextResponse.json({ error: "No. Rumah hanya boleh berupa angka" }, { status: 400 });
      }

      const cleanBlock =
        body.blok && body.house_number
          ? formatBlockNumber(String(body.blok), String(body.house_number))
          : String(body.block_number || "").trim().toUpperCase();
      const cleanName = String(body.head_of_family || "").trim();
      const cleanPhone = body.phone_wa ? String(body.phone_wa).trim() : null;
      const newStatus = (body.status as HouseStatus) || existingHouse.status;
      const newGroup =
        body.patrol_group && body.patrol_group !== "unassigned"
          ? (body.patrol_group as PatrolDay)
          : null;
      const nextJoinedAt =
        body.joined_at && /^\d{4}-\d{2}-\d{2}$/.test(String(body.joined_at).trim())
          ? String(body.joined_at).trim()
          : existingHouse.joined_at || "2024-06-01";
      const nextCleanlinessSubscribed =
        typeof body.cleanliness_subscribed === "boolean"
          ? body.cleanliness_subscribed
          : existingHouse.cleanliness_subscribed;

      if (!cleanBlock || !cleanName) {
        return NextResponse.json({ error: "Blok, No. Rumah (angka), dan nama kepala keluarga wajib diisi" }, { status: 400 });
      }
      if (cleanBlock.length > 20) {
        return NextResponse.json({ error: "Kombinasi Blok dan No. Rumah maksimal 20 karakter" }, { status: 400 });
      }

      const cleanEditEmail = body.email !== undefined ? String(body.email || "").trim().toLowerCase() : undefined;
      if (cleanEditEmail !== undefined && cleanEditEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEditEmail)) {
        return NextResponse.json({ error: "Format alamat email tidak valid" }, { status: 400 });
      }

      const linkedResidentUser = await prisma.user.findFirst({
        where: { house_id: existingHouse.id },
        orderBy: { created_at: "asc" },
      });

      if (cleanEditEmail !== undefined && linkedResidentUser) {
        if (!cleanEditEmail) {
          return NextResponse.json(
            { error: "Alamat email wajib diisi untuk akun warga (digunakan untuk OTP reset password)." },
            { status: 400 }
          );
        }
        const dupEmail = await prisma.user.findFirst({
          where: { email: cleanEditEmail, id: { not: linkedResidentUser.id } },
        });
        if (dupEmail) {
          return NextResponse.json(
            { error: "Alamat email tersebut sudah digunakan oleh akun lain." },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        let nextQrToken = existingHouse.qr_token;
        if (cleanBlock !== existingHouse.block_number) {
          const suffixMatch = existingHouse.qr_token.match(/-(\d+)$/);
          let numericCode = suffixMatch ? parseInt(suffixMatch[1], 10) : 1000 + (await tx.house.count());
          nextQrToken = generateQrToken(cleanBlock, numericCode);
          while (
            nextQrToken !== existingHouse.qr_token &&
            (await tx.house.findUnique({ where: { qr_token: nextQrToken } }))
          ) {
            numericCode += 1;
            nextQrToken = generateQrToken(cleanBlock, numericCode);
          }
        }

        const h = await tx.house.update({
          where: { id: existingHouse.id },
          data: {
            block_number: cleanBlock,
            qr_token: nextQrToken,
            head_of_family: cleanName,
            phone_wa: cleanPhone,
            status: newStatus,
            patrol_group: newGroup,
            joined_at: nextJoinedAt,
            cleanliness_subscribed: nextCleanlinessSubscribed,
          },
        });

        // Sinkronkan tagihan iuran berdasarkan tanggal bergabung & status langganan kebersihan
        const joinedMonth = nextJoinedAt.slice(0, 7);
        const dues = calculateDuesAmounts(nextCleanlinessSubscribed);
        await tx.duesBill.deleteMany({
          where: {
            house_id: h.id,
            status: "unpaid",
            period_month: { lt: joinedMonth },
          },
        });
        await tx.duesBill.updateMany({
          where: {
            house_id: h.id,
            status: "unpaid",
          },
          data: {
            kas_amount: dues.kas_amount,
            cleanliness_amount: dues.cleanliness_amount,
            amount: dues.amount,
          },
        });
        if (h.status === "occupied") {
          const periodsToSync = getPeriodMonthsRange(joinedMonth, getCurrentPeriodMonth());
          if (periodsToSync.length > 0) {
            await tx.duesBill.createMany({
              data: periodsToSync.map((period) => ({
                id: makeDuesId(cleanBlock, period),
                house_id: h.id,
                period_month: period,
                amount: dues.amount,
                kas_amount: dues.kas_amount,
                cleanliness_amount: dues.cleanliness_amount,
                status: "unpaid" as const,
              })),
              skipDuplicates: true,
            });
          }
        }

        await syncHousePatrolSchedules(tx, {
          houseId: h.id,
          patrolGroup: newGroup,
          previousPatrolGroup: (existingHouse.patrol_group as PatrolDay | null) ?? null,
          isOccupied: h.status === "occupied",
          actorId: actor.id,
        });

        if (cleanName !== existingHouse.head_of_family || cleanBlock !== existingHouse.block_number) {
          await syncHouseIdentityInMeetings(tx, {
            houseId: existingHouse.id,
            oldName: existingHouse.head_of_family,
            newName: cleanName,
            newBlock: cleanBlock,
          });
        }

        let updatedResidentUser = null;
        if (linkedResidentUser) {
          const nextUsername = await resolveUniqueUsername(
            tx,
            cleanName,
            cleanBlock,
            linkedResidentUser.id
          );
          const userUpdateData: {
            full_name: string;
            username: string;
            phone_wa?: string;
            email?: string;
          } = {
            full_name: cleanName,
            username: nextUsername,
          };
          if (cleanPhone) userUpdateData.phone_wa = cleanPhone;
          if (cleanEditEmail) userUpdateData.email = cleanEditEmail;
          updatedResidentUser = await tx.user.update({
            where: { id: linkedResidentUser.id },
            data: userUpdateData,
            include: { house: true },
          });
        }

        return { house: h, user: updatedResidentUser };
      });

      try {
        await writeAuditLog({
          userId: actor.id,
          action: "UPDATE",
          tableName: "houses",
          recordId: updated.house.id,
          oldValues: {
            block_number: existingHouse.block_number,
            head_of_family: existingHouse.head_of_family,
            phone_wa: existingHouse.phone_wa,
            status: existingHouse.status,
            patrol_group: existingHouse.patrol_group,
            ...(linkedResidentUser ? { username: linkedResidentUser.username } : {}),
          },
          newValues: {
            block_number: updated.house.block_number,
            head_of_family: updated.house.head_of_family,
            phone_wa: updated.house.phone_wa,
            status: updated.house.status,
            patrol_group: updated.house.patrol_group,
            ...(updated.user ? { username: updated.user.username } : {}),
          },
        });
      } catch (auditErr) {
        console.warn("Audit log warning:", auditErr);
      }

      return NextResponse.json({
        house: updated.house,
        user: updated.user ? sanitizeUser(updated.user) : null,
      });
    }

    // Action 3: Buat akun login untuk rumah yang sudah ada (Hanya Ketua)
    if (body.action === "create_account") {
      if (actor.role !== "ketua") {
        return NextResponse.json({ error: "Hanya Ketua yang berhak membuat akun" }, { status: 403 });
      }
      const house = await prisma.house.findUnique({ where: { id: body.house_id } });
      if (!house) {
        return NextResponse.json({ error: "Rumah tidak ditemukan" }, { status: 404 });
      }

      const cleanCreateEmail = String(body.email || "").trim().toLowerCase();
      if (!cleanCreateEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCreateEmail)) {
        return NextResponse.json(
          { error: "Alamat email aktif wajib diisi untuk OTP reset password." },
          { status: 400 }
        );
      }
      const existingEmailUser = await prisma.user.findUnique({ where: { email: cleanCreateEmail } });
      if (existingEmailUser) {
        return NextResponse.json(
          { error: "Alamat email tersebut sudah terdaftar pada akun lain." },
          { status: 400 }
        );
      }

      const existingUsersCount = await prisma.user.count({ where: { house_id: house.id } });
      const userId = makeUserId(house.block_number, existingUsersCount + 1);
      const username = await prisma.$transaction((tx) =>
        resolveUniqueUsername(tx, house.head_of_family, house.block_number)
      );
      const passwordHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);
      const newUser = await prisma.user.create({
        data: {
          id: userId,
          house_id: house.id,
          username,
          full_name: house.head_of_family,
          email: cleanCreateEmail,
          phone_wa: house.phone_wa || `08${Date.now().toString().slice(-10)}`,
          password_hash: passwordHash,
          role: "warga",
          is_active: true,
        },
      });

      await writeAuditLog({
        userId: actor.id,
        action: "CREATE",
        tableName: "users",
        recordId: newUser.id,
        newValues: { username, house_id: house.id },
      });

      return NextResponse.json({
        user: sanitizeUser(newUser),
        defaultPassword: DEFAULT_WARGA_PASSWORD,
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/warga error:", error);
    return NextResponse.json({ error: "Gagal memperbarui data warga" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || actor.role !== "ketua") {
      return NextResponse.json(
        { error: "Hanya Ketua Paguyuban yang berhak menghapus data warga" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const houseId = searchParams.get("id");
    if (!houseId) {
      return NextResponse.json({ error: "ID rumah/warga wajib diisi" }, { status: 400 });
    }

    if (houseId === actor.house_id) {
      return NextResponse.json(
        { error: "Tidak dapat menghapus rumah/akun Ketua Paguyuban yang sedang aktif" },
        { status: 400 }
      );
    }

    const existingHouse = await prisma.house.findUnique({
      where: { id: houseId },
      include: { users: { select: { id: true } } },
    });
    if (!existingHouse) {
      return NextResponse.json({ error: "Data rumah/warga tidak ditemukan" }, { status: 404 });
    }

    const userIds = existingHouse.users.map((u) => u.id);

    await prisma.$transaction(async (tx) => {
      if (userIds.length > 0) {
        // Alihkan referensi historis/pengurus ke Ketua aktif agar tidak kena Foreign Key constraint
        await tx.cashTransaction.updateMany({
          where: { created_by: { in: userIds } },
          data: { created_by: actor.id },
        });
        await tx.cashTransaction.updateMany({
          where: { approved_by: { in: userIds } },
          data: { approved_by: actor.id },
        });
        await tx.duesBill.updateMany({
          where: { received_by: { in: userIds } },
          data: { received_by: actor.id },
        });
        await tx.patrolSchedule.updateMany({
          where: { created_by: { in: userIds } },
          data: { created_by: actor.id },
        });
        await tx.patrolAttendance.updateMany({
          where: { recorded_by: { in: userIds } },
          data: { recorded_by: actor.id },
        });
        await tx.jimpitanSession.updateMany({
          where: { closed_by: { in: userIds } },
          data: { closed_by: actor.id },
        });
        await tx.jimpitanSession.updateMany({
          where: { verified_by: { in: userIds } },
          data: { verified_by: actor.id },
        });
        await tx.jimpitanLog.updateMany({
          where: { scanned_by: { in: userIds } },
          data: { scanned_by: actor.id },
        });
        await tx.inventoryLoan.updateMany({
          where: { handled_by: { in: userIds } },
          data: { handled_by: actor.id },
        });
        await tx.announcement.updateMany({
          where: { created_by: { in: userIds } },
          data: { created_by: actor.id },
        });
        await tx.announcement.updateMany({
          where: { approved_by: { in: userIds } },
          data: { approved_by: actor.id },
        });
        await tx.roleHistory.updateMany({
          where: { assigned_by: { in: userIds } },
          data: { assigned_by: actor.id },
        });

        // Hapus data personal milik user yang akan dihapus
        await tx.inventoryLoan.deleteMany({ where: { borrower_id: { in: userIds } } });
        await tx.auditLog.deleteMany({ where: { user_id: { in: userIds } } });
        await tx.otpVerification.deleteMany({ where: { user_id: { in: userIds } } });
        await tx.roleHistory.deleteMany({ where: { user_id: { in: userIds } } });
        await tx.patrolSchedule.deleteMany({ where: { user_id: { in: userIds } } });
        await tx.patrolAttendance.deleteMany({ where: { user_id: { in: userIds } } });
        await tx.user.deleteMany({ where: { id: { in: userIds } } });
      }

      // Hapus data terikat rumah lalu hapus rumah itu sendiri
      await tx.duesBill.deleteMany({ where: { house_id: houseId } });
      await tx.jimpitanLog.deleteMany({ where: { house_id: houseId } });
      await tx.house.delete({ where: { id: houseId } });
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "DELETE",
        tableName: "houses",
        recordId: existingHouse.id,
        oldValues: {
          block_number: existingHouse.block_number,
          head_of_family: existingHouse.head_of_family,
        },
      });
    } catch (auditErr) {
      console.warn("Audit log warning:", auditErr);
    }

    return NextResponse.json({ ok: true, deletedHouseId: houseId });
  } catch (error: unknown) {
    console.error("DELETE /api/warga error:", error);
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: `Gagal menghapus data warga dari database: ${errMsg.split("\n").pop() || errMsg}` },
      { status: 500 }
    );
  }
}
