"use client";

import React, { useState, useEffect } from "react";
import { Search, Plus, Home, Phone, Shield, UserPlus, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockHouses, mockUsers } from "@/lib/mock-data";
import { PATROL_DAYS, DEFAULT_WARGA_PASSWORD } from "@/lib/constants";
import { type House, type HouseStatus, type PatrolDay, type User } from "@/lib/types";
import { cn, getStatusBadgeColor, getStatusLabel, generateId, generateUsername } from "@/lib/utils";

export default function DataWargaPage() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("warga", "create");
  const isKetua = user?.role === "ketua";

  const [houses, setHouses] = useState<House[]>(mockHouses);
  const [users, setUsers] = useState<User[]>(mockUsers);

  useEffect(() => {
    fetch("/api/warga")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.houses?.length) setHouses(data.houses);
        if (data?.users?.length) setUsers(data.users);
      })
      .catch(() => {});
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);

  // Satu form terpadu (Data Rumah/Warga + Akun Login)
  const [blockNumber, setBlockNumber] = useState("");
  const [headOfFamily, setHeadOfFamily] = useState("");
  const [phoneWa, setPhoneWa] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<HouseStatus>("occupied");
  const [patrolGroup, setPatrolGroup] = useState<string>("unassigned");
  const [alsoCreateAccount, setAlsoCreateAccount] = useState(true);

  const [createdAccountInfo, setCreatedAccountInfo] = useState<{
    fullName: string;
    username: string;
    password: string;
    blockNumber: string;
  } | null>(null);

  const filtered = houses.filter((h) => {
    if (groupFilter === "unassigned" && h.patrol_group) return false;
    if (groupFilter !== "all" && groupFilter !== "unassigned" && h.patrol_group !== groupFilter) return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      h.block_number.toLowerCase().includes(q) ||
      h.head_of_family.toLowerCase().includes(q)
    );
  });

  const getHouseAccount = (houseId: string) => {
    return users.find((u) => u.house_id === houseId);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBlock = blockNumber.toUpperCase();

    try {
      const res = await fetch("/api/warga", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          block_number: cleanBlock,
          head_of_family: headOfFamily,
          phone_wa: phoneWa,
          status,
          patrol_group: patrolGroup,
          email,
          create_account: isKetua && alsoCreateAccount,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.house) setHouses((prev) => [data.house, ...prev]);
        if (data.user) {
          setUsers((prev) => [data.user, ...prev]);
          setCreatedAccountInfo({
            fullName: data.user.full_name,
            username: data.user.username,
            password: data.defaultPassword || DEFAULT_WARGA_PASSWORD,
            blockNumber: cleanBlock,
          });
        }
        setShowForm(false);
        setBlockNumber("");
        setHeadOfFamily("");
        setPhoneWa("");
        setEmail("");
        setPatrolGroup("unassigned");
        return;
      }
    } catch {
      // Fallback local state jika DB belum aktif
    }

    const newHouseId = `house-${generateId()}`;
    const newHouse: House = {
      id: newHouseId,
      block_number: cleanBlock,
      head_of_family: headOfFamily,
      phone_wa: phoneWa,
      status,
      patrol_group: patrolGroup === "unassigned" ? null : (patrolGroup as PatrolDay),
      qr_token: `QR-${cleanBlock}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
    };
    setHouses((prev) => [newHouse, ...prev]);

    // Hanya Ketua yang dapat membuatkan akun
    if (isKetua && alsoCreateAccount) {
      const uname = generateUsername(headOfFamily, cleanBlock);
      const newUser: User = {
        id: `usr-${generateId()}`,
        house_id: newHouseId,
        username: uname,
        full_name: headOfFamily,
        email: email.trim() || `${uname}@paguyuban.id`,
        phone_wa: phoneWa || "-",
        role: "warga",
        is_active: true,
        created_at: new Date().toISOString(),
      };
      setUsers((prev) => [newUser, ...prev]);
      setCreatedAccountInfo({
        fullName: headOfFamily,
        username: uname,
        password: DEFAULT_WARGA_PASSWORD,
        blockNumber: cleanBlock,
      });
    }

    setShowForm(false);
    setBlockNumber("");
    setHeadOfFamily("");
    setPhoneWa("");
    setEmail("");
    setPatrolGroup("unassigned");
  };

  const handleQuickCreateAccount = async (house: House) => {
    if (!isKetua) return;
    try {
      const res = await fetch("/api/warga", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_account", house_id: house.id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUsers((prev) => [data.user, ...prev]);
          setCreatedAccountInfo({
            fullName: data.user.full_name,
            username: data.user.username,
            password: data.defaultPassword || DEFAULT_WARGA_PASSWORD,
            blockNumber: house.block_number,
          });
          return;
        }
      }
    } catch {}

    const uname = generateUsername(house.head_of_family, house.block_number);
    const newUser: User = {
      id: `usr-${generateId()}`,
      house_id: house.id,
      username: uname,
      full_name: house.head_of_family,
      email: `${uname}@paguyuban.id`,
      phone_wa: house.phone_wa || "-",
      role: "warga",
      is_active: true,
      created_at: new Date().toISOString(),
    };
    setUsers((prev) => [newUser, ...prev]);
    setCreatedAccountInfo({
      fullName: house.head_of_family,
      username: uname,
      password: DEFAULT_WARGA_PASSWORD,
      blockNumber: house.block_number,
    });
  };

  const handleGroupChange = async (houseId: string, value: string) => {
    setHouses((prev) =>
      prev.map((h) =>
        h.id === houseId
          ? { ...h, patrol_group: value === "unassigned" ? null : (value as PatrolDay) }
          : h
      )
    );
    fetch("/api/warga", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_patrol_group",
        house_id: houseId,
        patrol_group: value,
      }),
    }).catch(() => {});
  };

  const getGroupLabel = (group?: PatrolDay | null) => {
    if (!group) return "Belum Memilih Grup";
    return PATROL_DAYS.find((d) => d.value === group)?.label || group;
  };

  const previewUsername =
    blockNumber.trim() && headOfFamily.trim()
      ? generateUsername(headOfFamily, blockNumber)
      : "nama.norumah";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Data Warga & KK</h1>
          <p className="text-sm text-muted-foreground">
            Master data rumah, grup ronda mingguan, dan pembuatan akun warga (khusus Ketua Paguyuban)
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4" />
            {isKetua ? "Tambah Warga & Akun" : "Tambah Data Rumah / Warga"}
          </Button>
        )}
      </div>

      {/* Created Account Credential Banner */}
      {createdAccountInfo && (
        <Card className="border-green-400 bg-green-50/50 dark:bg-green-950/20">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-green-900 dark:text-green-100">
                  Akun Warga Berhasil Dibuat ({createdAccountInfo.fullName} - Blok {createdAccountInfo.blockNumber})
                </p>
                <p className="text-xs text-green-800 dark:text-green-200 mt-1">
                  Username: <code className="px-1.5 py-0.5 rounded bg-background border font-mono font-bold">{createdAccountInfo.username}</code>{" "}
                  • Password Default: <code className="px-1.5 py-0.5 rounded bg-background border font-mono font-bold">{createdAccountInfo.password}</code>
                </p>
              </div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setCreatedAccountInfo(null)}>Tutup</Button>
          </CardContent>
        </Card>
      )}

      {/* Satu Form Inputan Terpadu */}
      {showForm && canManage && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">
              {isKetua ? "Tambah Data Warga & Akun Login" : "Tambah Data Rumah / Warga Baru"}
            </CardTitle>
            <CardDescription>
              Pilih grup ronda untuk warga baru atau biarkan sebagai &quot;Belum Memilih Grup Ronda&quot;.
              {isKetua && ` Akun login warga otomatis memakai password default "${DEFAULT_WARGA_PASSWORD}".`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Blok / No. Rumah</label>
                <Input required placeholder="Contoh: D-01" value={blockNumber} onChange={(e) => setBlockNumber(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nama Kepala Keluarga</label>
                <Input required placeholder="Nama lengkap..." value={headOfFamily} onChange={(e) => setHeadOfFamily(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">No. WhatsApp</label>
                <Input placeholder="0812..." value={phoneWa} onChange={(e) => setPhoneWa(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status Hunian</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as HouseStatus)}
                >
                  <option value="occupied">Dihuni</option>
                  <option value="empty">Kosong</option>
                </select>
              </div>
              <div className={isKetua ? "" : "md:col-span-2"}>
                <label className="text-xs font-medium text-muted-foreground">Grup Ronda Mingguan</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={patrolGroup}
                  onChange={(e) => setPatrolGroup(e.target.value)}
                >
                  <option value="unassigned">-- Belum Memilih Grup Ronda --</option>
                  {PATROL_DAYS.map((day) => (
                    <option key={day.value} value={day.value}>
                      Grup {day.label}
                    </option>
                  ))}
                </select>
              </div>

              {isKetua && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Email (Opsional)</label>
                    <Input type="email" placeholder="nama@paguyuban.id" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
                  </div>

                  <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        id="alsoCreateAccount"
                        type="checkbox"
                        checked={alsoCreateAccount}
                        onChange={(e) => setAlsoCreateAccount(e.target.checked)}
                        className="rounded border-input"
                      />
                      <label htmlFor="alsoCreateAccount" className="text-xs font-medium text-foreground">
                        Buatkan akun login warga secara otomatis
                      </label>
                    </div>
                    {alsoCreateAccount && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                        <div>
                          <span className="text-muted-foreground">Username Otomatis: </span>
                          <code className="font-mono font-bold bg-background px-1.5 py-0.5 rounded border">{previewUsername}</code>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Password Default: </span>
                          <code className="font-mono font-bold bg-background px-1.5 py-0.5 rounded border">{DEFAULT_WARGA_PASSWORD}</code>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
                <Button type="submit">Simpan Data</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Cari blok atau kepala keluarga..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <select
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
        >
          <option value="all">Semua Grup Ronda</option>
          <option value="unassigned">Belum Memilih Grup Ronda</option>
          {PATROL_DAYS.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Rumah ({filtered.length})</CardTitle>
          <CardDescription>
            Total {houses.filter((h) => h.status === "occupied").length} rumah dihuni •{" "}
            {houses.filter((h) => h.status === "occupied" && !h.patrol_group).length} warga belum memilih grup ronda
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Blok</th>
                  <th className="pb-3 font-medium">Kepala Keluarga</th>
                  <th className="pb-3 font-medium">Username Akun</th>
                  <th className="pb-3 font-medium">No. WhatsApp</th>
                  <th className="pb-3 font-medium">Grup Ronda</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((h) => {
                  const account = getHouseAccount(h.id);
                  return (
                    <tr key={h.id} className="hover:bg-muted/50">
                      <td className="py-3 font-bold flex items-center gap-2">
                        <Home className="w-4 h-4 text-primary" />
                        {h.block_number}
                      </td>
                      <td className="py-3">{h.head_of_family}</td>
                      <td className="py-3">
                        {account ? (
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-secondary">
                            {account.username}
                          </span>
                        ) : isKetua ? (
                          <Button size="sm" variant="outline" onClick={() => handleQuickCreateAccount(h)}>
                            <UserPlus className="w-3.5 h-3.5" /> Buat Akun
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Belum dibuat</span>
                        )}
                      </td>
                      <td className="py-3">
                        {h.phone_wa ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Phone className="w-3.5 h-3.5" /> {h.phone_wa}
                          </span>
                        ) : "-"}
                      </td>
                      <td className="py-3">
                        {canManage ? (
                          <select
                            className={cn(
                              "h-8 rounded-md border border-input px-2 text-xs font-medium",
                              !h.patrol_group ? "bg-yellow-50 text-yellow-800 border-yellow-300" : "bg-background"
                            )}
                            value={h.patrol_group || "unassigned"}
                            onChange={(e) => handleGroupChange(h.id, e.target.value)}
                          >
                            <option value="unassigned">Belum Memilih Grup Ronda</option>
                            {PATROL_DAYS.map((day) => (
                              <option key={day.value} value={day.value}>
                                {day.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className={cn(
                            "inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-medium",
                            h.patrol_group ? "bg-blue-100 text-blue-800" : "bg-yellow-100 text-yellow-800"
                          )}>
                            <Shield className="w-3 h-3" />
                            {getGroupLabel(h.patrol_group)}
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(h.status))}>
                          {getStatusLabel(h.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
