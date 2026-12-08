"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  FileText, Plus, CheckCircle2, Clock, Users, Home, Calendar,
  Printer, X, Pencil, Trash2, ShieldCheck, AlertCircle, Search,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DocumentHeader } from "@/components/brand-logo";
import { useAuth } from "@/contexts/auth-context";
import { mockHouses, mockUsers } from "@/lib/mock-data";
import { type House, type User, type MeetingNote, type MeetingAttendanceStatus } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

interface DraftAttendance {
  house_id: string | null;
  participant_name: string;
  block_number: string;
  status: MeetingAttendanceStatus;
  notes: string;
}

export default function NotulensiPertemuanPage() {
  const { user } = useAuth();
  const canView = Boolean(user);
  const canWrite = Boolean(user && ["sekretaris", "ketua"].includes(user.role));
  const isKetua = user?.role === "ketua";
  const isWakil = user?.role === "wakil";

  const [notes, setNotes] = useState<MeetingNote[]>([]);
  const [houses, setHouses] = useState<House[]>(mockHouses);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form Create / Edit state
  const [showForm, setShowForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [meetingNumber, setMeetingNumber] = useState<string>("1");
  const [meetingDate, setMeetingDate] = useState<string>("");
  const [hostHouseId, setHostHouseId] = useState<string>("");
  const [customHostName, setCustomHostName] = useState<string>("");
  const [summary, setSummary] = useState<string>("");
  const [draftAttendances, setDraftAttendances] = useState<DraftAttendance[]>([]);
  const [attendanceSearch, setAttendanceSearch] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);

  // Detail & Print Modal
  const [detailNote, setDetailNote] = useState<MeetingNote | null>(null);
  const [isRatifying, setIsRatifying] = useState(false);

  const buildDefaultAttendances = useCallback((houseList: House[]): DraftAttendance[] => {
    return houseList
      .filter((h) => h.status === "occupied")
      .map((h) => ({
        house_id: h.id,
        participant_name: h.head_of_family,
        block_number: h.block_number,
        status: "hadir" as MeetingAttendanceStatus,
        notes: "",
      }));
  }, []);

  const fetchNotulensi = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/notulensi");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.notes)) setNotes(data.notes);
        if (Array.isArray(data?.houses)) setHouses(data.houses);
        if (Array.isArray(data?.users)) setUsersList(data.users);
      }
    } catch {
      // Fallback ke mockHouses untuk daftar tuan rumah/absensi
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setMeetingDate(new Date().toLocaleDateString("en-CA"));
    fetchNotulensi();
  }, [fetchNotulensi]);

  const openCreateForm = () => {
    const nextNumber = notes.length > 0 ? Math.max(...notes.map((n) => n.meeting_number)) + 1 : 1;
    const occupied = houses.filter((h) => h.status === "occupied");
    setEditingNoteId(null);
    setMeetingNumber(String(nextNumber));
    setMeetingDate(new Date().toLocaleDateString("en-CA"));
    setHostHouseId(occupied[0]?.id || "custom");
    setCustomHostName("");
    setSummary("");
    setDraftAttendances(buildDefaultAttendances(houses));
    setAttendanceSearch("");
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowForm(true);
  };

  const openEditForm = (note: MeetingNote) => {
    setEditingNoteId(note.id);
    setMeetingNumber(String(note.meeting_number));
    setMeetingDate(note.meeting_date);
    setHostHouseId(note.host_house_id || "custom");
    setCustomHostName(note.host_house_id ? "" : note.host_name);
    setSummary(note.summary);

    const existingMap = new Map(
      (note.attendances || []).map((a) => [a.house_id || `${a.block_number}-${a.participant_name}`, a])
    );
    const merged: DraftAttendance[] = houses
      .filter((h) => h.status === "occupied")
      .map((h) => {
        const prev = existingMap.get(h.id);
        return {
          house_id: h.id,
          participant_name: h.head_of_family,
          block_number: h.block_number,
          status: (prev?.status as MeetingAttendanceStatus) || "hadir",
          notes: prev?.notes || "",
        };
      });
    setDraftAttendances(merged);
    setAttendanceSearch("");
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowForm(true);
  };

  const setAttendanceStatus = (index: number, status: MeetingAttendanceStatus) => {
    setDraftAttendances((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, status } : item))
    );
  };

  const setAllAttendanceStatus = (status: MeetingAttendanceStatus) => {
    setDraftAttendances((prev) => prev.map((item) => ({ ...item, status })));
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || isSaving) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const selectedHouse = houses.find((h) => h.id === hostHouseId);
    const resolvedHostName =
      hostHouseId === "custom"
        ? customHostName.trim()
        : selectedHouse
        ? `${selectedHouse.head_of_family} (Blok ${selectedHouse.block_number})`
        : customHostName.trim();

    if (!resolvedHostName) {
      setErrorMsg("Tuan rumah pertemuan wajib dipilih atau diisi.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...(editingNoteId ? { action: "update", id: editingNoteId } : {}),
        meeting_number: parseInt(meetingNumber, 10),
        meeting_date: meetingDate,
        host_house_id: hostHouseId === "custom" ? null : hostHouseId || null,
        host_name: resolvedHostName,
        summary,
        attendances: draftAttendances,
      };

      const res = await fetch("/api/notulensi", {
        method: editingNoteId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan notulensi pertemuan.");
        return;
      }

      if (data.note) {
        if (editingNoteId) {
          setNotes((prev) => prev.map((n) => (n.id === editingNoteId ? data.note : n)));
          setSuccessMsg(`Notulensi Pertemuan ke-${data.note.meeting_number} berhasil diperbarui.`);
        } else {
          setNotes((prev) => [data.note, ...prev]);
          setSuccessMsg(`Notulensi Pertemuan ke-${data.note.meeting_number} berhasil disimpan dan menunggu pengesahan Ketua & Wakil.`);
        }
        setShowForm(false);
        setEditingNoteId(null);
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRatify = async (noteId: string, roleAction: "approve_ketua" | "approve_wakil") => {
    if (isRatifying) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRatifying(true);
    try {
      const res = await fetch("/api/notulensi", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({ action: roleAction, id: noteId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengesahkan notulensi.");
        return;
      }
      if (data.note) {
        setNotes((prev) => prev.map((n) => (n.id === noteId ? data.note : n)));
        if (detailNote?.id === noteId) setDetailNote(data.note);
        setSuccessMsg(
          `Notulensi Pertemuan ke-${data.note.meeting_number} berhasil disahkan oleh ${
            roleAction === "approve_ketua" ? "Ketua" : "Wakil Ketua"
          }.`
        );
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    } finally {
      setIsRatifying(false);
    }
  };

  const handleDeleteNote = async (note: MeetingNote) => {
    if (!canWrite) return;
    if (!confirm(`Hapus permanen Notulensi Pertemuan ke-${note.meeting_number}?`)) return;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/notulensi?id=${encodeURIComponent(note.id)}`, {
        method: "DELETE",
        headers: user?.id ? { "x-user-id": user.id } : undefined,
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMsg(data.error || "Gagal menghapus notulensi.");
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      if (detailNote?.id === note.id) setDetailNote(null);
      setSuccessMsg(`Notulensi Pertemuan ke-${note.meeting_number} telah dihapus.`);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    }
  };

  const getUserName = (uid: string | null, fallbackUser?: User | null) => {
    if (fallbackUser?.full_name) return fallbackUser.full_name;
    if (!uid) return "-";
    return usersList.find((u) => u.id === uid)?.full_name || uid;
  };

  const getRatificationBadge = (note: MeetingNote) => {
    if (note.approved_by_ketua && note.approved_by_wakil) {
      return { label: "Sah (Ketua & Wakil)", cls: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200" };
    }
    if (note.approved_by_ketua || note.approved_by_wakil) {
      return {
        label: note.approved_by_ketua ? "Disahkan Ketua (Menunggu Wakil)" : "Disahkan Wakil (Menunggu Ketua)",
        cls: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200",
      };
    }
    return { label: "Menunggu Pengesahan", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" };
  };

  if (!canView) {
    return (
      <Card className="max-w-lg mx-auto mt-10">
        <CardContent className="p-8 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-destructive mx-auto" />
          <h2 className="text-lg font-bold">Akses Terbatas</h2>
          <p className="text-sm text-muted-foreground">
            Menu <strong>Notulensi Pertemuan</strong> hanya dapat diakses oleh Sekretaris, Ketua, dan Wakil Ketua Paguyuban.
          </p>
        </CardContent>
      </Card>
    );
  }

  const hadirCount = draftAttendances.filter((a) => a.status === "hadir").length;
  const izinCount = draftAttendances.filter((a) => a.status === "izin").length;
  const alfaCount = draftAttendances.filter((a) => a.status === "alfa").length;

  const filteredDraftAttendances = draftAttendances
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (!attendanceSearch.trim()) return true;
      const q = attendanceSearch.toLowerCase();
      return (
        item.block_number.toLowerCase().includes(q) ||
        item.participant_name.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notulensi Rapat</h1>
          <p className="text-sm text-muted-foreground">
            {canWrite || isKetua || isWakil
              ? "Pencatatan hasil rapat paguyuban oleh Sekretaris & pengesahan resmi oleh Ketua dan Wakil Ketua"
              : "Daftar hasil notulensi rapat Paguyuban Perumahan Bukit Tentrem"}
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => (showForm ? setShowForm(false) : openCreateForm())}>
            <Plus className="w-4 h-4" />
            {showForm ? "Tutup Form" : "Buat Notulensi"}
          </Button>
        )}
      </div>

      {/* Banners */}
      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm print:hidden">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setErrorMsg(null)}>Tutup</Button>
        </div>
      )}

      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSuccessMsg(null)}>Tutup</Button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Total Pertemuan</p>
              <p className="text-2xl font-bold mt-1">{notes.length}</p>
            </div>
            <FileText className="w-8 h-8 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Disahkan Ketua &amp; Wakil</p>
              <p className="text-2xl font-bold text-green-600 mt-1">
                {notes.filter((n) => n.approved_by_ketua && n.approved_by_wakil).length}
              </p>
            </div>
            <ShieldCheck className="w-8 h-8 text-green-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Menunggu Pengesahan</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {notes.filter((n) => !n.approved_by_ketua || !n.approved_by_wakil).length}
              </p>
            </div>
            <Clock className="w-8 h-8 text-amber-600" />
          </CardContent>
        </Card>
      </div>

      {/* Form Input Notulensi (Sekretaris / Ketua) */}
      {showForm && canWrite && (
        <Card className="border-primary/40 print:hidden">
          <CardHeader>
            <CardTitle className="text-base">
              {editingNoteId ? `Edit Notulensi Pertemuan Ke-${meetingNumber}` : "Input Notulensi Pertemuan Baru"}
            </CardTitle>
            <CardDescription>
              Lengkapi pertemuan ke-, tuan rumah, absensi rapat warga, dan hasil pertemuan untuk disahkan Ketua &amp; Wakil Ketua.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveNote} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Pertemuan Ke-</label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={meetingNumber}
                    onChange={(e) => setMeetingNumber(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Tanggal Pertemuan</label>
                  <Input
                    type="date"
                    required
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Tuan Rumah</label>
                  <select
                    required
                    className="mt-1 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    value={hostHouseId}
                    onChange={(e) => setHostHouseId(e.target.value)}
                  >
                    {houses
                      .filter((h) => h.status === "occupied")
                      .map((h) => (
                        <option key={h.id} value={h.id}>
                          Blok {h.block_number} — {h.head_of_family}
                        </option>
                      ))}
                    <option value="custom">Lainnya / Balai Pertemuan...</option>
                  </select>
                </div>
              </div>

              {hostHouseId === "custom" && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Nama Tuan Rumah / Lokasi Pertemuan</label>
                  <Input
                    required
                    placeholder="Contoh: Balai Warga / Pos Ronda Utama"
                    value={customHostName}
                    onChange={(e) => setCustomHostName(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}

              {/* Absensi Rapat */}
              <div className="space-y-3 rounded-xl border border-border p-4 bg-muted/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      Absensi Rapat ({draftAttendances.length} Rumah Dihuni)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Hadir: <strong className="text-green-600">{hadirCount}</strong> •{" "}
                      Izin: <strong className="text-amber-600">{izinCount}</strong> •{" "}
                      Tidak Hadir: <strong className="text-red-600">{alfaCount}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setAllAttendanceStatus("hadir")}>
                      Hadir Semua
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setAllAttendanceStatus("alfa")}>
                      Reset Tidak Hadir
                    </Button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input
                    placeholder="Cari blok atau nama warga..."
                    className="pl-9"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                  />
                </div>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {filteredDraftAttendances.map(({ item, idx }) => (
                    <div
                      key={item.house_id || idx}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border bg-background p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          <span className="font-bold text-primary">Blok {item.block_number}</span> — {item.participant_name}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(
                          [
                            { val: "hadir", label: "Hadir", activeCls: "bg-green-600 text-white border-green-600" },
                            { val: "izin", label: "Izin", activeCls: "bg-amber-500 text-white border-amber-500" },
                            { val: "alfa", label: "Tidak Hadir", activeCls: "bg-red-600 text-white border-red-600" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setAttendanceStatus(idx, opt.val)}
                            className={cn(
                              "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                              item.status === opt.val
                                ? opt.activeCls
                                : "bg-background text-muted-foreground border-border hover:bg-accent"
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hasil Pertemuan */}
              <div>
                <label className="text-xs font-medium text-muted-foreground">Hasil Pertemuan / Keputusan Rapat</label>
                <textarea
                  required
                  rows={5}
                  placeholder="Tuliskan poin pembahasan, keputusan rapat, dan tindak lanjut..."
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="mt-1 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={isSaving}>
                  Batal
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? "Menyimpan..." : editingNoteId ? "Simpan Perubahan" : "Simpan Notulensi"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Daftar Notulensi Pertemuan */}
      <div className="space-y-4 print:hidden">
        {isLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Memuat data notulensi pertemuan...
            </CardContent>
          </Card>
        ) : notes.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Belum ada notulensi pertemuan yang tercatat. {canWrite && "Klik tombol Buat Notulensi untuk memulai."}
            </CardContent>
          </Card>
        ) : (
          notes.map((note) => {
            const badge = getRatificationBadge(note);
            const noteAtts = note.attendances || [];
            const noteHadir = noteAtts.filter((a) => a.status === "hadir").length;

            return (
              <Card key={note.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="font-bold">
                          Pertemuan Ke-{note.meeting_number}
                        </Badge>
                        <span className={cn("text-xs px-2.5 py-0.5 rounded-full font-medium", badge.cls)}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(note.meeting_date)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Home className="w-3.5 h-3.5" />
                          Tuan Rumah: <strong className="text-foreground">{note.host_name}</strong>
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          Hadir: <strong className="text-foreground">{noteHadir}/{noteAtts.length}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isKetua && !note.approved_by_ketua && (
                        <Button
                          size="sm"
                          variant="success"
                          disabled={isRatifying}
                          onClick={() => handleRatify(note.id, "approve_ketua")}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Sahkan (Ketua)
                        </Button>
                      )}
                      {isWakil && !note.approved_by_wakil && (
                        <Button
                          size="sm"
                          variant="success"
                          disabled={isRatifying}
                          onClick={() => handleRatify(note.id, "approve_wakil")}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Sahkan (Wakil)
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setDetailNote(note)}>
                        Detail &amp; Cetak
                      </Button>
                      {canWrite && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => openEditForm(note)} title="Edit Notulensi">
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteNote(note)}
                            title="Hapus Notulensi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-foreground/90 whitespace-pre-line line-clamp-3 bg-muted/30 rounded-lg p-3 border border-border/60">
                    {note.summary}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-muted-foreground pt-1">
                    <span>Notulis: <strong>{getUserName(note.created_by, note.creator)}</strong></span>
                    <span>
                      Pengesahan Ketua:{" "}
                      <strong className={note.approved_by_ketua ? "text-green-600" : "text-amber-600"}>
                        {note.approved_by_ketua
                          ? `${getUserName(note.approved_by_ketua, note.ketua_approver)} ✓`
                          : "Belum"}
                      </strong>
                    </span>
                    <span>
                      Pengesahan Wakil:{" "}
                      <strong className={note.approved_by_wakil ? "text-green-600" : "text-amber-600"}>
                        {note.approved_by_wakil
                          ? `${getUserName(note.approved_by_wakil, note.wakil_approver)} ✓`
                          : "Belum"}
                      </strong>
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal Detail & Cetak Notulensi */}
      {detailNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:static print:bg-transparent print:p-0"
          onClick={() => setDetailNote(null)}
        >
          <Card
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl border-primary/40 print:max-h-none print:shadow-none print:border-0"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border pb-4 print:hidden">
              <div>
                <CardTitle className="text-lg">
                  Notulensi Pertemuan Ke-{detailNote.meeting_number}
                </CardTitle>
                <CardDescription className="mt-1">
                  {formatDate(detailNote.meeting_date)} • Tuan Rumah: {detailNote.host_name}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDetailNote(null)}
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-5 pt-5">
              <div className="hidden print:block">
                <DocumentHeader
                  documentTitle={`Notulensi Pertemuan Ke-${detailNote.meeting_number}`}
                  documentSubtitle={formatDate(detailNote.meeting_date)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Pertemuan Ke</p>
                  <p className="font-bold mt-0.5">Ke-{detailNote.meeting_number}</p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Tanggal</p>
                  <p className="font-semibold mt-0.5">{formatDate(detailNote.meeting_date)}</p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground uppercase font-medium">Tuan Rumah</p>
                  <p className="font-semibold mt-0.5">{detailNote.host_name}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Hasil Pertemuan</h3>
                <div className="rounded-lg border border-border bg-background p-4 text-sm whitespace-pre-line leading-relaxed">
                  {detailNote.summary}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">
                  Daftar Absensi Rapat ({(detailNote.attendances || []).length} Peserta)
                </h3>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                        <th className="py-2 px-3 font-medium">Blok</th>
                        <th className="py-2 px-3 font-medium">Nama Warga</th>
                        <th className="py-2 px-3 font-medium">Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(detailNote.attendances || []).map((att) => (
                        <tr key={att.id}>
                          <td className="py-2 px-3 font-bold">{att.block_number}</td>
                          <td className="py-2 px-3">{att.participant_name}</td>
                          <td className="py-2 px-3">
                            <span
                              className={cn(
                                "text-xs px-2 py-0.5 rounded-full font-medium capitalize",
                                att.status === "hadir"
                                  ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200"
                                  : att.status === "izin"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                                  : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"
                              )}
                            >
                              {att.status === "alfa" ? "Tidak Hadir" : att.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Lembar Pengesahan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border text-center text-xs">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Notulis (Sekretaris)</p>
                  <p className="font-bold text-sm mt-3">{getUserName(detailNote.created_by, detailNote.creator)}</p>
                  <p className="text-green-600 mt-1">Dicatat</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Mengetahui / Mengesahkan Ketua</p>
                  <p className="font-bold text-sm mt-3">
                    {detailNote.approved_by_ketua
                      ? getUserName(detailNote.approved_by_ketua, detailNote.ketua_approver)
                      : "Menunggu Pengesahan"}
                  </p>
                  <p className={detailNote.approved_by_ketua ? "text-green-600 mt-1" : "text-amber-600 mt-1"}>
                    {detailNote.approved_ketua_at ? `Disahkan ${formatDate(detailNote.approved_ketua_at)}` : "Belum disahkan"}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Mengetahui / Mengesahkan Wakil</p>
                  <p className="font-bold text-sm mt-3">
                    {detailNote.approved_by_wakil
                      ? getUserName(detailNote.approved_by_wakil, detailNote.wakil_approver)
                      : "Menunggu Pengesahan"}
                  </p>
                  <p className={detailNote.approved_by_wakil ? "text-green-600 mt-1" : "text-amber-600 mt-1"}>
                    {detailNote.approved_wakil_at ? `Disahkan ${formatDate(detailNote.approved_wakil_at)}` : "Belum disahkan"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-border print:hidden">
                {isKetua && !detailNote.approved_by_ketua && (
                  <Button
                    type="button"
                    variant="success"
                    disabled={isRatifying}
                    onClick={() => handleRatify(detailNote.id, "approve_ketua")}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Sahkan sebagai Ketua
                  </Button>
                )}
                {isWakil && !detailNote.approved_by_wakil && (
                  <Button
                    type="button"
                    variant="success"
                    disabled={isRatifying}
                    onClick={() => handleRatify(detailNote.id, "approve_wakil")}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Sahkan sebagai Wakil
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" />
                  Cetak Notulensi
                </Button>
                <Button type="button" variant="secondary" onClick={() => setDetailNote(null)}>
                  Tutup
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
