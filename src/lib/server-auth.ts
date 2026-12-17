import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifySessionToken } from "@/lib/security";
import { makeRecordId } from "@/lib/utils";
import { type UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "paguyuban_user_id";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(rawToken);

  if (userId) {
    const found = await prisma.user.findUnique({
      where: { id: userId },
      include: { house: true },
    });
    if (found && found.is_active) return found;
  }

  return null;
}

export async function writeAuditLog(params: {
  userId: string;
  action: string;
  tableName: string;
  recordId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
}) {
  return prisma.auditLog.create({
    data: {
      id: makeRecordId("LOG"),
      user_id: params.userId,
      action: params.action,
      table_name: params.tableName,
      record_id: params.recordId,
      old_values: params.oldValues ? (params.oldValues as object) : undefined,
      new_values: params.newValues ? (params.newValues as object) : undefined,
    },
  });
}

export function sanitizeUser(user: {
  id: string;
  house_id: string;
  username: string;
  full_name: string;
  email: string;
  phone_wa: string;
  role: UserRole | string;
  is_active: boolean;
  created_at: Date | string;
  house?: unknown;
}) {
  return {
    id: user.id,
    house_id: user.house_id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    phone_wa: user.phone_wa,
    role: user.role as UserRole,
    is_active: user.is_active,
    created_at:
      typeof user.created_at === "string"
        ? user.created_at
        : user.created_at.toISOString(),
    house: user.house,
  };
}
