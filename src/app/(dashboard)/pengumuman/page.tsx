"use client";

import React, { useState, useEffect } from "react";
import { Megaphone, Plus, CheckCircle2, Pencil, Trash2, X, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockAnnouncements, mockUsers } from "@/lib/mock-data";
import { type Announcement, type User } from "@/lib/types";
import { formatDateTime, generateId } from "@/lib/utils";

export default function PengumumanPage() {
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission("warga", "create");
  const canApprove = hasPermission("warga", "approve_surat");

  const [announcements, setAnnouncements] = useState<Announcement[]>(mockAnnouncements);
  const [usersList, setUsersList] = useState<User[]>(mockUsers);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // State Modal Edit Pengumuman
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    fetch("/api/pengumuman")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.announcements)) setAnnouncements(data.announcements);
        if (Array.isArray(data?.users)) setUsersList(data.users);
      })
      .catch(() => {});
  }, []);

  // Saat halaman Pengumuman dibuka, tandai pengumuman yang sudah terbit sebagai terbaca
  useEffect(() => {
    const publishedIds = announcements.filter((a) => Boolean(a.approved_by)).map((a) => a.id);
    if (publishedIds.length === 0) return;
    try {
      const storageKey = `paguyuban_read_announcements_${user?.id || "guest"}`;
      const raw = localStorage.getItem(storageKey);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const merged = Array.from(new Set([...(Array.isArray(existing) ? existing : []), ...publishedIds]));
      localStorage.setItem(storageKey, JSON.stringify(merged));
      window.dispatchEvent(new Event("paguyuban:announcements-read"));
    } catch {}
  }, [announcements, user?.id]);

  const getUserName = (id: string | null) => {
    if (!id) return "-";
    return usersList.find((u) => u.id === id)?.full_name || id;
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/pengumuman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan pengumuman.");
        return;
      }
      if (data.announcement) {
        setAnnouncements((prev) => [data.announcement, ...prev]);
        setShowForm(false);
        setTitle("");
        setContent("");
        setSuccessMsg(
          data.announcement.approved_by
            ? "Pengumuman berhasil diterbitkan."
            : "Draft pengumuman berhasil dibuat dan menunggu persetujuan Ketua."
        );
        return;
      }
    } catch {}

    const newAnn: Announcement = {
      id: `ann-${generateId()}`,
      title,
      content,
      created_by: user?.id || "usr-3",
      approved_by: user?.role === "ketua" ? user.id : null,
      published_at: new Date().toISOString(),
    };
    setAnnouncements((prev) => [newAnn, ...prev]);
    setShowForm(false);
    setTitle("");
    setContent("");
  };

  const handleStartEdit = (ann: Announcement) => {
    if (!canCreate) return;
    setEditingAnn(ann);
    setEditTitle(ann.title);
    setEditContent(ann.content);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate || !editingAnn || isSavingEdit) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSavingEdit(true);

    try {
      const res = await fetch("/api/pengumuman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: editingAnn.id,
          title: editTitle,
          content: editContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal memperbarui pengumuman.");
        return;
      }
      if (data.announcement) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === editingAnn.id ? data.announcement : a))
        );
        setEditingAnn(null);
        setSuccessMsg(
          data.announcement.approved_by
            ? "Pengumuman berhasil diperbarui."
            : "Pengumuman berhasil diperbarui dan menunggu persetujuan Ketua."
        );
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (ann: Announcement) => {
    if (!canCreate) return;
    if (!confirm(`Hapus pengumuman "${ann.title}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/pengumuman?id=${encodeURIComponent(ann.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMsg(data.error || "Gagal menghapus pengumuman.");
        return;
      }
      setAnnouncements((prev) => prev.filter((a) => a.id !== ann.id));
      setSuccessMsg(`Pengumuman "${ann.title}" telah dihapus.`);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server/database.");
    }
  };

  const handleApprove = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/pengumuman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengesahkan pengumuman.");
        return;
      }
      if (data.announcement) {
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? data.announcement : a)));
        setSuccessMsg("Pengumuman berhasil disetujui & disahkan.");
        return;
      }
    } catch {}

    setAnnouncements((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approved_by: user?.id || "usr-1" } : a))
    );
  };

  const visibleAnnouncements = announcements.filter(
    (a) => Boolean(a.approved_by) || canCreate || canApprove
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Papan Pengumuman</h1>
          <p className="text-sm text-muted-foreground">Informasi resmi kegiatan & pemberitahuan warga perumahan</p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4" />
            Buat Pengumuman
          </Button>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setErrorMsg(null)}>Tutup</Button>
        </div>
      )}

      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSuccessMsg(null)}>Tutup</Button>
        </div>
      )}

      {showForm && canCreate && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Tulis Pengumuman Baru</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Judul Pengumuman</label>
                <Input required placeholder="Contoh: Jadwal Kerja Bakti..." value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Isi Pengumuman</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Tulis detail informasi untuk warga..."
                  className="mt-1 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
                <Button type="submit">Publikasikan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {visibleAnnouncements.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Belum ada pengumuman yang diterbitkan.
            </CardContent>
          </Card>
        ) : (
          visibleAnnouncements.map((ann) => (
            <Card key={ann.id}>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                      <Megaphone className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{ann.title}</CardTitle>
                      <CardDescription className="mt-1">
                        Oleh: {getUserName(ann.created_by)} • {formatDateTime(ann.published_at)}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {ann.approved_by ? (
                      <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200 px-2.5 py-1 rounded-full font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Disahkan
                      </span>
                    ) : canApprove ? (
                      <Button size="sm" variant="success" onClick={() => handleApprove(ann.id)}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Setujui &amp; Sahkan
                      </Button>
                    ) : (
                      <span className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 px-2.5 py-1 rounded-full font-medium">
                        Draft (Menunggu Ketua)
                      </span>
                    )}
                    {canCreate && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleStartEdit(ann)}>
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(ann)}
                          title="Hapus Pengumuman"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{ann.content}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Popup Modal Edit Pengumuman */}
      {editingAnn && canCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isSavingEdit && setEditingAnn(null)}
        >
          <Card
            className="w-full max-w-lg shadow-2xl border-primary/40"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4 border-b border-border">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-primary" />
                  Edit Pengumuman
                </CardTitle>
                <CardDescription className="mt-1">
                  {user?.role === "sekretaris"
                    ? "Perubahan oleh Sekretaris akan berstatus Draft hingga disetujui oleh Ketua."
                    : "Perbarui judul atau isi pengumuman."}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isSavingEdit}
                onClick={() => setEditingAnn(null)}
                aria-label="Tutup modal edit"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Judul Pengumuman</label>
                  <Input
                    required
                    disabled={isSavingEdit}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Isi Pengumuman</label>
                  <textarea
                    required
                    rows={5}
                    disabled={isSavingEdit}
                    className="mt-1 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingEdit}
                    onClick={() => setEditingAnn(null)}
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
    </div>
  );
}
