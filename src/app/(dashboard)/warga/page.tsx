"use client";

import React, { useState, useEffect } from "react";
import { Search, Plus, Home, Phone, Shield, UserPlus, CheckCircle2, AlertCircle, Pencil, X, Trash2, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockHouses, mockUsers } from "@/lib/mock-data";
import { PATROL_DAYS, DEFAULT_WARGA_PASSWORD, BLOCK_LETTERS } from "@/lib/constants";
import { type House, type HouseStatus, type PatrolDay, type User } from "@/lib/types";
import { cn, getStatusBadgeColor, getStatusLabel, generateId, generateUsername, formatBlockNumber, parseBlockNumber, formatDate } from "@/lib/utils";

export default function DataWargaPage() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("warga", "create");
  const isKetua = user?.role === "ketua";

  const [houses, setHouses] = useState<House[]>(mockHouses);
  const [users, setUsers] = useState<User[]>(mockUsers);

  useEffect(() => {
    setJoinedAt(new Date().toLocaleDateString("en-CA"));
    fetch("/api/warga")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.houses)) setHouses(data.houses);
        if (Array.isArray(data?.users)) setUsers(data.users);
      })
      .catch(() => {});
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);

  // Satu form terpadu (Data Rumah/Warga + Akun Login)
  const [selectedBlock, setSelectedBlock] = useState("A");
  const [houseNumber, setHouseNumber] = useState("");
  const [headOfFamily, setHeadOfFamily] = useState("");
  const [phoneWa, setPhoneWa] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<HouseStatus>("occupied");
  const [patrolGroup, setPatrolGroup] = useState<string>("unassigned");
  const [joinedAt, setJoinedAt] = useState<string>("");
  const [cleanlinessSubscribed, setCleanlinessSubscribed] = useState(true);
  const [alsoCreateAccount, setAlsoCreateAccount] = useState(true);

  const [createdAccountInfo, setCreatedAccountInfo] = useState<{
    fullName: string;
    username: string;
    password: string;
    blockNumber: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form edit data warga (Khusus Ketua)
  const [editingHouse, setEditingHouse] = useState<House | null>(null);
  const [editBlockLetter, setEditBlockLetter] = useState("A");
  const [editHouseNumber, setEditHouseNumber] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] = useState<HouseStatus>("occupied");
  const [editGroup, setEditGroup] = useState<string>("unassigned");
  const [editJoinedAt, setEditJoinedAt] = useState<string>("2024-06-01");
  const [editEmail, setEditEmail] = useState<string>("");
  const [editCleanlinessSubscribed, setEditCleanlinessSubscribed] = useState(true);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal buat akun cepat untuk rumah yang belum punya akun (Khusus Ketua)
  const [quickAccountHouse, setQuickAccountHouse] = useState<House | null>(null);
  const [quickAccountEmail, setQuickAccountEmail] = useState("");
  const [quickAccountError, setQuickAccountError] = useState<string | null>(null);
  const [isCreatingQuickAccount, setIsCreatingQuickAccount] = useState(false);

  // Modal konfirmasi hapus warga (Khusus Ketua)
  const [deletingHouse, setDeletingHouse] = useState<House | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const getHouseAccount = (houseId: string) => {
    return (
      users.find((u) => u.house_id === houseId && u.id !== "usr-admin-scan") ||
      users.find((u) => u.house_id === houseId)
    );
  };

  const filtered = houses.filter((h) => {
    if (groupFilter === "unassigned" && h.patrol_group) return false;
    if (groupFilter !== "all" && groupFilter !== "unassigned" && h.patrol_group !== groupFilter) return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const account = getHouseAccount(h.id);
    return (
      h.block_number.toLowerCase().includes(q) ||
      h.head_of_family.toLowerCase().includes(q) ||
      (isKetua && account?.email?.toLowerCase().includes(q))
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanBlock = formatBlockNumber(selectedBlock, houseNumber);
    if (!cleanBlock) {
      setErrorMsg("Blok dan No. Rumah wajib diisi.");
      return;
    }
    if (isKetua && alsoCreateAccount) {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg("Alamat email aktif wajib diisi dengan benar (digunakan untuk OTP reset password).");
        return;
      }
    }

    try {
      const res = await fetch("/api/warga", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          blok: selectedBlock,
          house_number: houseNumber,
          block_number: cleanBlock,
          head_of_family: headOfFamily,
          phone_wa: phoneWa,
          status,
          patrol_group: patrolGroup,
          joined_at: joinedAt,
          email,
          cleanliness_subscribed: cleanlinessSubscribed,
          create_account: isKetua && alsoCreateAccount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan data warga ke database.");
        return;
      }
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
      setSelectedBlock("A");
      setHouseNumber("");
      setHeadOfFamily("");
      setPhoneWa("");
      setEmail("");
      setCleanlinessSubscribed(true);
      setPatrolGroup("unassigned");
      return;
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
      return;
    }
  };

  const handleQuickCreateAccount = (house: House) => {
    if (!isKetua) return;
    setErrorMsg(null);
    setQuickAccountHouse(house);
    setQuickAccountEmail("");
    setQuickAccountError(null);
  };

  const handleConfirmQuickCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isKetua || !quickAccountHouse || isCreatingQuickAccount) return;
    setQuickAccountError(null);
    const cleanEmail = quickAccountEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setQuickAccountError("Masukkan alamat email aktif yang valid untuk OTP reset password.");
      return;
    }
    setIsCreatingQuickAccount(true);
    try {
      const res = await fetch("/api/warga", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          action: "create_account",
          house_id: quickAccountHouse.id,
          email: cleanEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuickAccountError(data.error || "Gagal membuat akun warga.");
        return;
      }
      if (data.user) {
        setUsers((prev) => [data.user, ...prev]);
        setCreatedAccountInfo({
          fullName: data.user.full_name,
          username: data.user.username,
          password: data.defaultPassword || DEFAULT_WARGA_PASSWORD,
          blockNumber: quickAccountHouse.block_number,
        });
        setQuickAccountHouse(null);
        setQuickAccountEmail("");
        return;
      }
    } catch {
      setQuickAccountError("Tidak dapat terhubung ke server/database.");
    } finally {
      setIsCreatingQuickAccount(false);
    }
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
      headers: {
        "Content-Type": "application/json",
        ...(user?.id ? { "x-user-id": user.id } : {}),
      },
      body: JSON.stringify({
        action: "update_patrol_group",
        house_id: houseId,
        patrol_group: value,
      }),
    }).catch(() => {});
  };

  const handleStartEdit = (house: House) => {
    if (!isKetua) return;
    const parsed = parseBlockNumber(house.block_number);
    const linkedAccount = getHouseAccount(house.id);
    setEditingHouse(house);
    setEditBlockLetter(BLOCK_LETTERS.includes(parsed.blok) ? parsed.blok : "A");
    setEditHouseNumber(parsed.houseNumber);
    setEditName(house.head_of_family);
    setEditPhone(house.phone_wa || "");
    setEditStatus(house.status);
    setEditGroup(house.patrol_group || "unassigned");
    setEditJoinedAt(house.joined_at || "2024-06-01");
    setEditEmail(linkedAccount?.email || "");
    setEditCleanlinessSubscribed(house.cleanliness_subscribed !== false);
    setShowForm(false);
    setErrorMsg(null);
    setEditError(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isKetua || !editingHouse || isSavingEdit) return;
    setEditError(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanBlock = formatBlockNumber(editBlockLetter, editHouseNumber);
    if (!cleanBlock) {
      setEditError("Blok dan No. Rumah wajib diisi.");
      return;
    }
    setIsSavingEdit(true);

    try {
      const res = await fetch("/api/warga", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          action: "update_house",
          house_id: editingHouse.id,
          blok: editBlockLetter,
          house_number: editHouseNumber,
          block_number: cleanBlock,
          head_of_family: editName,
          phone_wa: editPhone,
          status: editStatus,
          patrol_group: editGroup,
          joined_at: editJoinedAt,
          cleanliness_subscribed: editCleanlinessSubscribed,
          ...(getHouseAccount(editingHouse.id) ? { email: editEmail } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui data warga.");
        return;
      }
      if (data.house) {
        setHouses((prev) => prev.map((h) => (h.id === editingHouse.id ? data.house : h)));
        if (data.user) {
          setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
        }
        setSuccessMsg(`Data warga Blok ${data.house.block_number} (${data.house.head_of_family}) berhasil diperbarui.`);
        setEditingHouse(null);
      }
    } catch {
      setEditError("Tidak dapat terhubung ke server/database.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isKetua || !deletingHouse || isDeleting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/warga?id=${encodeURIComponent(deletingHouse.id)}`, {
        method: "DELETE",
        headers: {
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menghapus data warga.");
        setDeletingHouse(null);
        return;
      }
      setHouses((prev) => prev.filter((h) => h.id !== deletingHouse.id));
      setUsers((prev) => prev.filter((u) => u.house_id !== deletingHouse.id));
      setSuccessMsg(
        `Data warga Blok ${deletingHouse.block_number} (${deletingHouse.head_of_family}) berhasil dihapus permanen dari database.`
      );
      setDeletingHouse(null);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
      setDeletingHouse(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const getGroupLabel = (group?: PatrolDay | null) => {
    if (!group) return "Belum Memilih Grup";
    return PATROL_DAYS.find((d) => d.value === group)?.label || group;
  };

  const combinedBlock = formatBlockNumber(selectedBlock, houseNumber);
  const previewUsername =
    combinedBlock && headOfFamily.trim()
      ? generateUsername(headOfFamily, combinedBlock)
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

      {/* Error Banner */}
      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setErrorMsg(null)}>Tutup</Button>
        </div>
      )}

      {/* Success Banner */}
      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSuccessMsg(null)}>Tutup</Button>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Data Warga (Khusus Ketua) */}
      {deletingHouse && isKetua && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isDeleting && setDeletingHouse(null)}
        >
          <Card
            className="w-full max-w-md shadow-2xl border-destructive/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-destructive">
                <Trash2 className="w-4 h-4" />
                Hapus Data Warga Permanen
              </CardTitle>
              <CardDescription>
                Apakah Anda yakin ingin menghapus data warga <strong>Blok {deletingHouse.block_number} ({deletingHouse.head_of_family})</strong>?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground bg-destructive/10 text-destructive rounded-lg p-3">
                Data rumah, tagihan iuran, dan akun login warga yang terikat pada rumah ini akan dihapus permanen dari database MySQL.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDeleting}
                  onClick={() => setDeletingHouse(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                >
                  {isDeleting ? "Menghapus..." : "Ya, Hapus Permanen"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Edit Data Warga (Khusus Ketua) */}
      {editingHouse && isKetua && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isSavingEdit && setEditingHouse(null)}
        >
          <Card
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-primary" />
                  Edit Data Warga — Blok {editingHouse.block_number}
                </CardTitle>
                <CardDescription className="mt-1">
                  Khusus Ketua Paguyuban • Perubahan otomatis menyinkronkan jadwal ronda
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isSavingEdit}
                onClick={() => setEditingHouse(null)}
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {editError && (
                <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Blok (A - Z)</label>
                    <select
                      required
                      disabled={isSavingEdit}
                      className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      value={editBlockLetter}
                      onChange={(e) => setEditBlockLetter(e.target.value)}
                    >
                      {BLOCK_LETTERS.map((letter) => (
                        <option key={letter} value={letter}>
                          Blok {letter}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-muted-foreground">No. Rumah (Angka)</label>
                    <Input
                      required
                      inputMode="numeric"
                      pattern="[0-9]*"
                      disabled={isSavingEdit}
                      placeholder="Contoh: 01"
                      value={editHouseNumber}
                      onChange={(e) => setEditHouseNumber(e.target.value.replace(/\D/g, ""))}
                      className="mt-1"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Format tersimpan:{" "}
                      <code className="font-mono font-semibold text-foreground">
                        {formatBlockNumber(editBlockLetter, editHouseNumber) || `${editBlockLetter}-...`}
                      </code>
                    </p>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Nama Kepala Keluarga</label>
                  <Input
                    required
                    disabled={isSavingEdit}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">No. WhatsApp</label>
                  <Input
                    disabled={isSavingEdit}
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Status Hunian</label>
                  <select
                    disabled={isSavingEdit}
                    className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as HouseStatus)}
                  >
                    <option value="occupied">Dihuni</option>
                    <option value="empty">Kosong</option>
                  </select>
                </div>
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Grup Ronda Mingguan</label>
                    <select
                      disabled={isSavingEdit}
                      className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      value={editGroup}
                      onChange={(e) => setEditGroup(e.target.value)}
                    >
                      <option value="unassigned">-- Belum Memilih Grup Ronda --</option>
                      {PATROL_DAYS.map((day) => (
                        <option key={day.value} value={day.value}>
                          Grup {day.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Tanggal Bergabung Paguyuban</label>
                    <Input
                      type="date"
                      required
                      disabled={isSavingEdit}
                      value={editJoinedAt}
                      onChange={(e) => setEditJoinedAt(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>
                {getHouseAccount(editingHouse.id) && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Alamat Email Akun (Untuk OTP Reset Password)
                    </label>
                    <Input
                      type="email"
                      required
                      disabled={isSavingEdit}
                      placeholder="contoh: warga@gmail.com"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                )}
                <div className="sm:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isSavingEdit}
                      checked={editCleanlinessSubscribed}
                      onChange={(e) => setEditCleanlinessSubscribed(e.target.checked)}
                      className="mt-0.5 rounded border-input"
                    />
                    <span className="text-xs leading-relaxed">
                      <strong className="text-foreground">Berlangganan Kebersihan (Rp 40.000/bulan)</strong>
                      <span className="block text-muted-foreground">
                        Iuran Kas Warga Rp 10.000/bulan tetap wajib untuk setiap rumah. Jika tidak dicentang, tagihan yang belum lunas otomatis disesuaikan menjadi Rp 10.000/bulan.
                      </span>
                    </span>
                  </label>
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingEdit}
                    onClick={() => setEditingHouse(null)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={isSavingEdit}>
                    {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Buat Akun Warga + Email Wajib (Khusus Ketua) */}
      {quickAccountHouse && isKetua && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !isCreatingQuickAccount && setQuickAccountHouse(null)}
        >
          <Card className="w-full max-w-md border-primary/40 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base">
                  Buat Akun Login — Blok {quickAccountHouse.block_number}
                </CardTitle>
                <CardDescription>
                  {quickAccountHouse.head_of_family} • Email aktif wajib diisi untuk OTP reset password
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isCreatingQuickAccount}
                onClick={() => setQuickAccountHouse(null)}
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {quickAccountError && (
                <div className="mb-3 rounded-lg bg-red-500/10 border border-red-500/25 p-2.5 text-xs text-red-600 dark:text-red-400">
                  {quickAccountError}
                </div>
              )}
              <form onSubmit={handleConfirmQuickCreateAccount} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Alamat Email Aktif <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="email"
                    required
                    placeholder="contoh: warga@gmail.com"
                    value={quickAccountEmail}
                    onChange={(e) => setQuickAccountEmail(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isCreatingQuickAccount}
                    onClick={() => setQuickAccountHouse(null)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={isCreatingQuickAccount}>
                    {isCreatingQuickAccount ? "Membuat Akun..." : "Buat Akun Warga"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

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
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Blok (A - Z)</label>
                  <select
                    required
                    className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    value={selectedBlock}
                    onChange={(e) => setSelectedBlock(e.target.value)}
                  >
                    {BLOCK_LETTERS.map((letter) => (
                      <option key={letter} value={letter}>
                        Blok {letter}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">No. Rumah (Angka)</label>
                  <Input
                    required
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="Contoh: 01"
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value.replace(/\D/g, ""))}
                    className="mt-1"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Format Blok / No. Rumah:{" "}
                    <code className="font-mono font-semibold text-foreground">
                      {combinedBlock || `${selectedBlock}-...`}
                    </code>
                  </p>
                </div>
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
              <div>
                <label className="text-xs font-medium text-muted-foreground">Tanggal Bergabung Paguyuban</label>
                <Input
                  type="date"
                  required
                  value={joinedAt}
                  onChange={(e) => setJoinedAt(e.target.value)}
                  className="mt-1"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Iuran bulanan warga otomatis dimulai pada bulan &amp; tahun ini.
                </p>
              </div>
              <div className={isKetua ? "" : ""}>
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

              <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                <label htmlFor="cleanlinessSubscribedAdd" className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="cleanlinessSubscribedAdd"
                    type="checkbox"
                    checked={cleanlinessSubscribed}
                    onChange={(e) => setCleanlinessSubscribed(e.target.checked)}
                    className="mt-0.5 rounded border-input"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="text-foreground">Berlangganan Kebersihan (+ Rp 40.000/bulan)</strong>
                    <span className="block text-muted-foreground">
                      Iuran Kas Warga Rp 10.000/bulan wajib bagi setiap warga. Centang jika rumah ini ikut berlangganan kebersihan (Total Rp 50.000/bln).
                    </span>
                  </span>
                </label>
              </div>

              {isKetua && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Email Aktif (Wajib untuk OTP Reset Password) <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="email"
                      required={alsoCreateAccount}
                      placeholder="contoh: warga@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1"
                    />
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
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {filtered.map((h) => {
              const account = getHouseAccount(h.id);
              return (
                <div key={h.id} className="rounded-xl border border-border p-4 space-y-3 bg-background">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-base flex items-center gap-1.5">
                        <Home className="w-4 h-4 text-primary" />
                        {h.block_number} — {h.head_of_family}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {h.phone_wa || "Belum ada No. WA"} • Gabung: {h.joined_at ? formatDate(h.joined_at) : "-"}
                      </p>
                      <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                <label htmlFor="cleanlinessSubscribedAdd" className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="cleanlinessSubscribedAdd"
                    type="checkbox"
                    checked={cleanlinessSubscribed}
                    onChange={(e) => setCleanlinessSubscribed(e.target.checked)}
                    className="mt-0.5 rounded border-input"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="text-foreground">Berlangganan Kebersihan (+ Rp 40.000/bulan)</strong>
                    <span className="block text-muted-foreground">
                      Iuran Kas Warga Rp 10.000/bulan wajib bagi setiap warga. Centang jika rumah ini ikut berlangganan kebersihan (Total Rp 50.000/bln).
                    </span>
                  </span>
                </label>
              </div>

              {isKetua && (
                        <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 break-all">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>{account?.email || "Email belum terdaftar"}</span>
                        </p>
                      )}
                    </div>
                    <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0", getStatusBadgeColor(h.status))}>
                      {getStatusLabel(h.status)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full font-medium",
                        h.cleanliness_subscribed !== false
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-500/15 text-muted-foreground"
                      )}
                    >
                      {h.cleanliness_subscribed !== false ? "Langganan Kebersihan" : "Kas Wajib Saja"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      {account ? (
                        <span className="font-mono px-2 py-0.5 rounded bg-secondary">{account.username}</span>
                      ) : isKetua ? (
                        <Button size="sm" variant="outline" onClick={() => handleQuickCreateAccount(h)}>
                          <UserPlus className="w-3.5 h-3.5" /> Buat Akun
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">Akun belum dibuat</span>
                      )}
                    </div>
                    <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                <label htmlFor="cleanlinessSubscribedAdd" className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="cleanlinessSubscribedAdd"
                    type="checkbox"
                    checked={cleanlinessSubscribed}
                    onChange={(e) => setCleanlinessSubscribed(e.target.checked)}
                    className="mt-0.5 rounded border-input"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="text-foreground">Berlangganan Kebersihan (+ Rp 40.000/bulan)</strong>
                    <span className="block text-muted-foreground">
                      Iuran Kas Warga Rp 10.000/bulan wajib bagi setiap warga. Centang jika rumah ini ikut berlangganan kebersihan (Total Rp 50.000/bln).
                    </span>
                  </span>
                </label>
              </div>

              {isKetua && (
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => handleStartEdit(h)}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Button>
                        {h.id !== user?.house_id && (
                          <Button size="sm" variant="destructive" onClick={() => setDeletingHouse(h)}>
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {canManage ? (
                    <select
                      className={cn(
                        "h-9 w-full rounded-md border border-input px-2.5 text-xs font-medium",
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
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 font-medium">Blok</th>
                  <th className="pb-3 font-medium">Kepala Keluarga</th>
                  <th className="pb-3 font-medium">Username Akun</th>
                  {isKetua && <th className="pb-3 font-medium">Email (OTP)</th>}
                  <th className="pb-3 font-medium">No. WhatsApp</th>
                  <th className="pb-3 font-medium">Bergabung</th>
                  <th className="pb-3 font-medium">Grup Ronda</th>
                  <th className="pb-3 font-medium">Status</th>
                  {isKetua && <th className="pb-3 font-medium text-right">Aksi</th>}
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
                      <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                <label htmlFor="cleanlinessSubscribedAdd" className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="cleanlinessSubscribedAdd"
                    type="checkbox"
                    checked={cleanlinessSubscribed}
                    onChange={(e) => setCleanlinessSubscribed(e.target.checked)}
                    className="mt-0.5 rounded border-input"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="text-foreground">Berlangganan Kebersihan (+ Rp 40.000/bulan)</strong>
                    <span className="block text-muted-foreground">
                      Iuran Kas Warga Rp 10.000/bulan wajib bagi setiap warga. Centang jika rumah ini ikut berlangganan kebersihan (Total Rp 50.000/bln).
                    </span>
                  </span>
                </label>
              </div>

              {isKetua && (
                        <td className="py-3 text-xs text-muted-foreground">
                          {account?.email ? (
                            <span className="inline-flex items-center gap-1 break-all">
                              <Mail className="w-3.5 h-3.5 shrink-0" /> {account.email}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                      )}
                      <td className="py-3">
                        {h.phone_wa ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Phone className="w-3.5 h-3.5" /> {h.phone_wa}
                          </span>
                        ) : "-"}
                      </td>
                      <td className="py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {h.joined_at ? formatDate(h.joined_at) : "-"}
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
                        <div className="flex flex-col gap-1 items-start">
                          <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", getStatusBadgeColor(h.status))}>
                            {getStatusLabel(h.status)}
                          </span>
                          <span
                            className={cn(
                              "text-[10px] px-2 py-0.5 rounded-full font-medium",
                              h.cleanliness_subscribed !== false
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {h.cleanliness_subscribed !== false ? "+ Kebersihan" : "Kas Wajib Saja"}
                          </span>
                        </div>
                      </td>
                      <div className="md:col-span-2 rounded-lg bg-muted/50 border border-border p-3">
                <label htmlFor="cleanlinessSubscribedAdd" className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="cleanlinessSubscribedAdd"
                    type="checkbox"
                    checked={cleanlinessSubscribed}
                    onChange={(e) => setCleanlinessSubscribed(e.target.checked)}
                    className="mt-0.5 rounded border-input"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="text-foreground">Berlangganan Kebersihan (+ Rp 40.000/bulan)</strong>
                    <span className="block text-muted-foreground">
                      Iuran Kas Warga Rp 10.000/bulan wajib bagi setiap warga. Centang jika rumah ini ikut berlangganan kebersihan (Total Rp 50.000/bln).
                    </span>
                  </span>
                </label>
              </div>

              {isKetua && (
                        <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                          <Button size="sm" variant="outline" onClick={() => handleStartEdit(h)}>
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </Button>
                          {h.id !== user?.house_id && (
                            <Button size="sm" variant="destructive" onClick={() => setDeletingHouse(h)}>
                              <Trash2 className="w-3.5 h-3.5" /> Hapus
                            </Button>
                          )}
                        </td>
                      )}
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
