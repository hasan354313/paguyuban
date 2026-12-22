import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, sanitizeUser, writeAuditLog } from "@/lib/server-auth";
import { resolveUniqueUsername, syncHouseIdentityInMeetings } from "@/lib/identity-sync";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({ user: sanitizeUser(user) });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json({ user: null });
  }
}

// Perbarui nama & username atau email akun sendiri (sinkron ke houses, Data Warga Ketua & login)
export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const hasEmail = body.email !== undefined;
    const hasFullName = body.full_name !== undefined;

    if (!hasEmail && !hasFullName) {
      return NextResponse.json(
        { error: "Tidak ada data profil yang dikirim untuk diperbarui." },
        { status: 400 }
      );
    }

    const updateData: { email?: string; full_name?: string; username?: string } = {};
    const oldValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};

    if (hasEmail) {
      const cleanEmail = String(body.email || "").trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json(
          { error: "Masukkan alamat email yang valid (contoh: nama@gmail.com)" },
          { status: 400 }
        );
      }
      if (cleanEmail !== actor.email.toLowerCase()) {
        const existingEmail = await prisma.user.findFirst({
          where: { email: cleanEmail, id: { not: actor.id } },
        });
        if (existingEmail) {
          return NextResponse.json(
            { error: "Alamat email tersebut sudah digunakan oleh akun lain." },
            { status: 409 }
          );
        }
        updateData.email = cleanEmail;
        oldValues.email = actor.email;
        newValues.email = cleanEmail;
      }
    }

    if (hasFullName) {
      const cleanName = String(body.full_name || "").trim().replace(/\s+/g, " ");
      if (cleanName.length < 2 || cleanName.length > 100) {
        return NextResponse.json(
          { error: "Nama lengkap harus antara 2 sampai 100 karakter." },
          { status: 400 }
        );
      }
      if (cleanName !== actor.full_name) {
        updateData.full_name = cleanName;
        oldValues.full_name = actor.full_name;
        newValues.full_name = cleanName;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ user: sanitizeUser(actor) });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (updateData.full_name) {
        const blockNumber = actor.house?.block_number || "";
        const nextUsername = await resolveUniqueUsername(
          tx,
          updateData.full_name,
          blockNumber,
          actor.id
        );
        updateData.username = nextUsername;
        oldValues.username = actor.username;
        newValues.username = nextUsername;

        if (actor.house) {
          const usersInHouse = await tx.user.count({ where: { house_id: actor.house_id } });
          if (actor.house.head_of_family === actor.full_name || usersInHouse <= 1) {
            await tx.house.update({
              where: { id: actor.house_id },
              data: { head_of_family: updateData.full_name },
            });
            await syncHouseIdentityInMeetings(tx, {
              houseId: actor.house_id,
              oldName: actor.house.head_of_family,
              newName: updateData.full_name,
              newBlock: actor.house.block_number,
            });
          }
        }
      }

      return tx.user.update({
        where: { id: actor.id },
        data: updateData,
        include: { house: true },
      });
    });

    try {
      await writeAuditLog({
        userId: actor.id,
        action: "UPDATE",
        tableName: "users",
        recordId: actor.id,
        oldValues,
        newValues,
      });
    } catch {}

    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json({ error: "Gagal memperbarui profil akun" }, { status: 500 });
  }
}
