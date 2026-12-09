import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/server-auth";
import { validateUploadedImageFile } from "@/lib/security";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentUser();
    if (!actor || !["ketua", "bendahara"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Hanya Bendahara atau Ketua yang dapat mengunggah nota transaksi" },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File nota wajib dilampirkan" }, { status: 400 });
    }

    const validation = await validateUploadedImageFile(file);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
    const filename = `nota-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${safeExt}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "nota");
    await mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({ url: `/uploads/nota/${filename}` });
  } catch (error) {
    console.error("POST /api/upload/nota error:", error);
    return NextResponse.json({ error: "Gagal mengunggah file nota" }, { status: 500 });
  }
}
