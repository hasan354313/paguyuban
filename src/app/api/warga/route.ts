import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { DEFAULT_WARGA_PASSWORD } from "@/lib/constants";
import { generateUsername } from "@/lib/utils";
import { type HouseStatus, type PatrolDay } from "@/lib/types";

export async function GET() {
  try {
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
      block_number,
      head_of_family,
      phone_wa,
      status,
      patrol_group,
      email,
      create_account,
    } = body;

    const cleanBlock = String(block_number).trim().toUpperCase();
    const cleanName = String(head_of_family).trim();

    if (!cleanBlock || !cleanName) {
      return NextResponse.json({ error: "Blok rumah dan nama kepala keluarga wajib diisi" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const qrToken = `QR-${cleanBlock}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const newHouse = await tx.house.create({
        data: {
          block_number: cleanBlock,
          head_of_family: cleanName,
          phone_wa: phone_wa ? String(phone_wa).trim() : null,
          status: (status as HouseStatus) || "occupied",
          patrol_group: patrol_group && patrol_group !== "unassigned" ? (patrol_group as PatrolDay) : null,
          qr_token: qrToken,
        },
      });

      // Buat tagihan bulan berjalan otomatis jika rumah dihuni
      if (newHouse.status === "occupied") {
        await tx.duesBill.create({
          data: {
            house_id: newHouse.id,
            period_month: "2024-11",
            amount: 50000,
            kas_amount: 10000,
            cleanliness_amount: 40000,
            status: "unpaid",
          },
        });
      }

      let createdUser = null;
      if (create_account && actor.role === "ketua") {
        const username = generateUsername(cleanName, cleanBlock);
        const passwordHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);
        createdUser = await tx.user.create({
          data: {
            house_id: newHouse.id,
            username,
            full_name: cleanName,
            email: email ? String(email).trim() : `${username}@paguyuban.id`,
            phone_wa: phone_wa ? String(phone_wa).trim() : `08${Date.now().toString().slice(-10)}`,
            password_hash: passwordHash,
            role: "warga",
            is_active: true,
          },
        });
      }

      return { newHouse, createdUser };
    });

    await writeAuditLog({
      userId: actor.id,
      action: "CREATE",
      tableName: "houses",
      recordId: result.newHouse.id,
      newValues: { block_number: cleanBlock, head_of_family: cleanName },
    });

    return NextResponse.json({
      house: result.newHouse,
      user: result.createdUser ? sanitizeUser(result.createdUser) : null,
      defaultPassword: result.createdUser ? DEFAULT_WARGA_PASSWORD : null,
    });
  } catch (error) {
    console.error("POST /api/warga error:", error);
    return NextResponse.json({ error: "Gagal menyimpan data warga" }, { status: 500 });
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
      const updated = await prisma.house.update({
        where: { id: body.house_id },
        data: {
          patrol_group:
            body.patrol_group && body.patrol_group !== "unassigned"
              ? (body.patrol_group as PatrolDay)
              : null,
        },
      });
      return NextResponse.json({ house: updated });
    }

    // Action 2: Buat akun login untuk rumah yang sudah ada (Hanya Ketua)
    if (body.action === "create_account") {
      if (actor.role !== "ketua") {
        return NextResponse.json({ error: "Hanya Ketua yang berhak membuat akun" }, { status: 403 });
      }
      const house = await prisma.house.findUnique({ where: { id: body.house_id } });
      if (!house) {
        return NextResponse.json({ error: "Rumah tidak ditemukan" }, { status: 404 });
      }

      const username = generateUsername(house.head_of_family, house.block_number);
      const passwordHash = await bcrypt.hash(DEFAULT_WARGA_PASSWORD, 10);
      const newUser = await prisma.user.create({
        data: {
          house_id: house.id,
          username,
          full_name: house.head_of_family,
          email: `${username}@paguyuban.id`,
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
