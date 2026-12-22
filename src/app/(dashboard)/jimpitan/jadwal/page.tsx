"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Plus, Trash2, Users, AlertCircle, Shield, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockPatrolSchedules, mockUsers, mockHouses } from "@/lib/mock-data";
import { PATROL_DAYS } from "@/lib/constants";
import { getActiveSessionInfo } from "@/lib/patrol-access";
import { type PatrolSchedule, type House, type PatrolDay, type User } from "@/lib/types";
import { formatDate, generateId, cn } from "@/lib/utils";

export default function JadwalRondaPage() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("jimpitan", "manage_schedule");

  const [houses, setHouses] = useState<House[]>(mockHouses);
  const [schedules, setSchedules] = useState<PatrolSchedule[]>(mockPatrolSchedules);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [now, setNow] = useState<Date | null>(null);
  const [selectedDay, setSelectedDay] = useState<PatrolDay>("senin");
  const [newDate, setNewDate] = useState<string>("2024-11-25");
  const [newUserId, setNewUserId] = useState<string>("usr-8");

  useEffect(() => {
    const current = new Date();
    setNow(current);
    const info = getActiveSessionInfo(current);
    setSelectedDay(info.activePatrolDay);
    setNewDate(info.sessionDateStr);

    const timer = setInterval(() => setNow(new Date()), 1000);
    fetch("/api/jimpitan/jadwal")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.houses?.length) setHouses(data.houses);
        if (data?.schedules?.length) setSchedules(data.schedules);
        if (data?.users?.length) setUsersList(data.users);
      })
      .catch(() => {});
    return () => clearInterval(timer);
  }, []);

  const activeInfo = now ? getActiveSessionInfo(now) : null;
  const wargaUsers = usersList.filter((u) => u.is_active);
  const occupiedHouses = houses.filter((h) => h.status === "occupied");
  const unassignedHouses = occupiedHouses.filter((h) => !h.patrol_group);

  const getUserName = (uid: string) => {
    return usersList.find((u) => u.id === uid)?.full_name || uid;
  };

  const handleAssignGroup = (houseId: string, day: string) => {
    setHouses((prev) =>
      prev.map((h) =>
        h.id === houseId
          ? { ...h, patrol_group: day === "unassigned" ? null : (day as PatrolDay) }
          : h
      )
    );
    fetch("/api/warga", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_patrol_group",
        house_id: houseId,
        patrol_group: day,
      }),
    }).catch(() => {});
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const exists = schedules.some((s) => s.patrol_date === newDate && s.user_id === newUserId);
    if (exists) {
      alert("Warga tersebut sudah terjadwal pada tanggal yang sama.");
      return;
    }
    try {
      const res = await fetch("/api/jimpitan/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patrol_date: newDate, user_id: newUserId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.schedule) {
          setSchedules((prev) => [data.schedule, ...prev]);
          return;
        }
      }
    } catch {}

    const item: PatrolSchedule = {
      id: `ps-${generateId()}`,
      patrol_date: newDate,
      user_id: newUserId,
      created_by: user?.id || "usr-3",
    };
    setSchedules((prev) => [item, ...prev]);
  };

  const handleDelete = (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    fetch(`/api/jimpitan/jadwal?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Jadwal Ronda Mingguan &amp; Harian</h1>
        <p className="text-sm text-muted-foreground">
          Pembagian grup ronda selama seminggu (Senin – Minggu) tersinkron dengan waktu terkini
        </p>
      </div>

      {now && activeInfo && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                Jadwal Aktif Malam Ini: <span className="text-primary">Grup {activeInfo.activePatrolLabel}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} •{" "}
                <span className="font-mono font-semibold">{now.toLocaleTimeString("id-ID")}</span>
              </p>
            </div>
          </div>
          <span
            className={cn(
              "text-xs px-3 py-1 rounded-full font-semibold self-start sm:self-center",
              activeInfo.isWithinPatrolHours
                ? "bg-green-100 text-green-800"
                : "bg-muted text-muted-foreground"
            )}
          >
            {activeInfo.isWithinPatrolHours ? "Jam Ronda Aktif (19:00 – 05:00)" : "Di Luar Jam Ronda (19:00 – 05:00)"}
          </span>
        </div>
      )}

      {/* Unassigned Residents Alert / Section */}
      {unassignedHouses.length > 0 && (
        <Card className="border-yellow-300 dark:border-yellow-800 bg-yellow-50/40 dark:bg-yellow-950/20">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600" />
              <CardTitle className="text-base text-yellow-900 dark:text-yellow-100">
                Warga Belum Memilih Grup Ronda ({unassignedHouses.length} Rumah)
              </CardTitle>
            </div>
            <CardDescription>
              Warga baru atau rumah yang belum dimasukkan ke jadwal malam tertentu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {unassignedHouses.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-2 p-3 rounded-lg bg-background border border-yellow-200 dark:border-yellow-900">
                  <div>
                    <p className="text-sm font-bold">{h.block_number}</p>
                    <p className="text-xs text-muted-foreground">{h.head_of_family}</p>
                  </div>
                  {canManage ? (
                    <select
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      value="unassigned"
                      onChange={(e) => handleAssignGroup(h.id, e.target.value)}
                    >
                      <option value="unassigned">Pilih Grup...</option>
                      {PATROL_DAYS.map((day) => (
                        <option key={day.value} value={day.value}>
                          {day.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800 font-medium">
                      Belum Memilih
                    </span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Weekly Schedule (7 Nights) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Jadwal Grup Ronda Seminggu (Setiap Malam)
          </CardTitle>
          <CardDescription>Pilih malam untuk melihat atau mengatur daftar warga yang bertugas</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 7-Day Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {PATROL_DAYS.map((day) => {
              const count = occupiedHouses.filter((h) => h.patrol_group === day.value).length;
              const isSelected = selectedDay === day.value;
              const isTonight = activeInfo?.activePatrolDay === day.value;
              return (
                <button
                  key={day.value}
                  onClick={() => setSelectedDay(day.value)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-colors cursor-pointer relative",
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-muted border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-medium opacity-80">Malam</p>
                    {isTonight && (
                      <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold uppercase", isSelected ? "bg-white/20 text-white" : "bg-green-100 text-green-800")}>
                        Hari Ini
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold">{day.shortLabel}</p>
                  <p className={cn("text-[11px] mt-1", isSelected ? "text-primary-foreground/90" : "text-muted-foreground")}>
                    {count} Warga
                  </p>
                </button>
              );
            })}
          </div>

          {/* Members of Selected Day */}
          <div className="border border-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Anggota Grup {PATROL_DAYS.find((d) => d.value === selectedDay)?.label}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {occupiedHouses
                .filter((h) => h.patrol_group === selectedDay)
                .map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
                    <div>
                      <p className="text-sm font-bold">{h.block_number}</p>
                      <p className="text-xs text-muted-foreground">{h.head_of_family}</p>
                    </div>
                    {canManage && (
                      <select
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                        value={h.patrol_group || "unassigned"}
                        onChange={(e) => handleAssignGroup(h.id, e.target.value)}
                      >
                        <option value="unassigned">Keluarkan (Belum Pilih)</option>
                        {PATROL_DAYS.map((day) => (
                          <option key={day.value} value={day.value}>
                            {day.shortLabel}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Specific Date Assignment for QR Scanner */}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Penugasan Tanggal Spesifik (Akses Scan QR)</CardTitle>
            <CardDescription>Dikelola oleh Sekretaris atau Ketua Paguyuban</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="w-full sm:w-48">
                <label className="text-xs font-medium text-muted-foreground">Tanggal Ronda</label>
                <Input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} className="mt-1" />
              </div>
              <div className="flex-1 w-full">
                <label className="text-xs font-medium text-muted-foreground">Pilih Petugas (Warga)</label>
                <select
                  className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                >
                  {wargaUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.house_id})
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit">
                <Plus className="w-4 h-4" />
                Jadwalkan
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            Daftar Jadwal Ronda Tanggal Spesifik
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-2.5 md:hidden">
            {schedules.map((s) => (
              <div key={s.id} className="rounded-xl border border-border p-3.5 flex items-center justify-between gap-3 bg-background">
                <div>
                  <p className="font-semibold text-sm">{getUserName(s.user_id)}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(s.patrol_date)} • Dibuat: {getUserName(s.created_by)}
                  </p>
                </div>
                {canManage && (
                  <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(s.id)} aria-label="Hapus jadwal">
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Tanggal</th>
                  <th className="pb-3 px-2 font-medium">Petugas Ronda</th>
                  <th className="pb-3 px-2 font-medium">Dibuat Oleh</th>
                  {canManage && <th className="pb-3 px-2 font-medium text-right whitespace-nowrap">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {schedules.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/50">
                    <td className="py-3 px-2 font-medium whitespace-nowrap">{formatDate(s.patrol_date)}</td>
                    <td className="py-3 px-2">{getUserName(s.user_id)}</td>
                    <td className="py-3 px-2 text-muted-foreground">{getUserName(s.created_by)}</td>
                    {canManage && (
                      <td className="py-3 px-2 text-right whitespace-nowrap">
                        <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(s.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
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
