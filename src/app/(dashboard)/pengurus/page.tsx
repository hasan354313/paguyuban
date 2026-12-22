"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Shield, UserPlus, UserMinus, ArrowRightLeft, FileSearch, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockUsers } from "@/lib/mock-data";
import { type User, type UserRole } from "@/lib/types";
import { ROLE_QUOTAS } from "@/lib/constants";
import { cn, getRoleName, getRoleBadgeColor } from "@/lib/utils";

export default function ManajemenPengurusPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("pengurus", "manage");

  const [users, setUsers] = useState<User[]>(mockUsers);
  const [selectedUserId, setSelectedUserId] = useState<string>("usr-8");
  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, "warga" | "ketua">>("sekretaris");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/pengurus")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.users?.length) setUsers(data.users);
      })
      .catch(() => {});
  }, []);

  const pengurusList = users.filter((u) => u.role !== "warga");
  const wargaList = users.filter((u) => u.role === "warga");

  const getActiveCount = (role: Exclude<UserRole, "warga">) => {
    return users.filter((u) => u.role === role).length;
  };

  const handleRevoke = async (userId: string) => {
    try {
      const res = await fetch("/api/pengurus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_role", user_id: userId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
          setErrorMsg(null);
          return;
        }
      }
    } catch {}

    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: "warga" } : u)));
    setErrorMsg(null);
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentCount = getActiveCount(selectedRole);
    const maxQuota = ROLE_QUOTAS[selectedRole];

    if (currentCount >= maxQuota) {
      setErrorMsg(
        `Kuota jabatan ${getRoleName(selectedRole)} sudah penuh (${currentCount}/${maxQuota})! Cabut jabatan pengurus lama terlebih dahulu.`
      );
      return;
    }

    try {
      const res = await fetch("/api/pengurus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "assign_role", user_id: selectedUserId, role: selectedRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menetapkan jabatan");
        return;
      }
      if (data.user) {
        setUsers((prev) => prev.map((u) => (u.id === selectedUserId ? data.user : u)));
        setErrorMsg(null);
        return;
      }
    } catch {}

    setUsers((prev) =>
      prev.map((u) => (u.id === selectedUserId ? { ...u, role: selectedRole } : u))
    );
    setErrorMsg(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen Pengurus</h1>
          <p className="text-sm text-muted-foreground">
            Pengangkatan & pencabutan jabatan dengan validasi kuota otomatis oleh Ketua Paguyuban
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/pengurus/sertijab">
            <Button variant="outline" size="sm">
              <ArrowRightLeft className="w-4 h-4" />
              Sertijab Ketua
            </Button>
          </Link>
          <Link href="/pengurus/audit">
            <Button variant="outline" size="sm">
              <FileSearch className="w-4 h-4" />
              Audit Log
            </Button>
          </Link>
        </div>
      </div>

      {/* Quota Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(Object.keys(ROLE_QUOTAS) as Array<Exclude<UserRole, "warga">>).map((role) => {
          const count = getActiveCount(role);
          const max = ROLE_QUOTAS[role];
          return (
            <Card key={role}>
              <CardContent className="p-4 text-center">
                <p className="text-xs font-medium text-muted-foreground">{getRoleName(role)}</p>
                <p className={cn("text-xl font-bold mt-1", count >= max ? "text-green-600" : "text-yellow-600")}>
                  {count} / {max}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Assign Form (Ketua Only) */}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary" />
              Angkat Pengurus Baru
            </CardTitle>
            <CardDescription>Pilih warga dan jabatan yang tersedia</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMsg && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 text-red-800 dark:text-red-200 rounded-lg p-3 flex items-center gap-2 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleAssign} className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <label className="text-xs font-medium text-muted-foreground">Pilih Warga</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  {wargaList.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.full_name} ({w.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-full sm:w-56">
                <label className="text-xs font-medium text-muted-foreground">Jabatan</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as Exclude<UserRole, "warga" | "ketua">)}
                >
                  <option value="wakil">Wakil Paguyuban (Maks 1)</option>
                  <option value="sekretaris">Sekretaris (Maks 2)</option>
                  <option value="bendahara">Bendahara (Maks 2)</option>
                  <option value="inventaris">Seksi Inventaris (Maks 1)</option>
                </select>
              </div>
              <Button type="submit">Tetapkan Jabatan</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Active Pengurus Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Struktur Pengurus Aktif
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {pengurusList.map((p) => (
              <div key={p.id} className="rounded-xl border border-border p-4 space-y-2.5 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{p.full_name}</p>
                    <p className="text-xs text-muted-foreground break-all">{p.email} • {p.phone_wa}</p>
                  </div>
                  <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0", getRoleBadgeColor(p.role))}>
                    {getRoleName(p.role)}
                  </span>
                </div>
                {canManage && (
                  <div className="pt-2 border-t border-border/60 flex justify-end">
                    {p.role === "ketua" ? (
                      <Link href="/pengurus/sertijab">
                        <Button size="sm" variant="outline">Transfer Ketua</Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="destructive" onClick={() => handleRevoke(p.id)}>
                        <UserMinus className="w-3.5 h-3.5" /> Cabut Jabatan
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium">Nama Pengurus</th>
                  <th className="pb-3 px-2 font-medium">Email / WA</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Jabatan</th>
                  {canManage && <th className="pb-3 px-2 font-medium text-right whitespace-nowrap">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pengurusList.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/50">
                    <td className="py-3 px-2 font-semibold">{p.full_name}</td>
                    <td className="py-3 px-2 text-muted-foreground">
                      {p.email} • {p.phone_wa}
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getRoleBadgeColor(p.role))}>
                        {getRoleName(p.role)}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3 px-2 text-right whitespace-nowrap">
                        {p.role === "ketua" ? (
                          <Link href="/pengurus/sertijab">
                            <Button size="sm" variant="outline">Transfer Ketua</Button>
                          </Link>
                        ) : (
                          <Button size="sm" variant="destructive" onClick={() => handleRevoke(p.id)}>
                            <UserMinus className="w-3.5 h-3.5" /> Cabut Jabatan
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
