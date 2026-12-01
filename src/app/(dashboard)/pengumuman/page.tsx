"use client";

import React, { useState } from "react";
import { Megaphone, Plus, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { mockAnnouncements, mockUsers } from "@/lib/mock-data";
import { type Announcement } from "@/lib/types";
import { formatDateTime, generateId } from "@/lib/utils";

export default function PengumumanPage() {
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission("warga", "create");
  const canApprove = hasPermission("warga", "approve_surat");

  const [announcements, setAnnouncements] = useState<Announcement[]>(mockAnnouncements);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const getUserName = (id: string | null) => {
    if (!id) return "-";
    return mockUsers.find((u) => u.id === id)?.full_name || id;
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const newAnn: Announcement = {
      id: `ann-${generateId()}`,
      title,
      content,
      created_by: user?.id || "usr-3",
      approved_by: canApprove ? user?.id || "usr-1" : null,
      published_at: new Date().toISOString(),
    };
    setAnnouncements((prev) => [newAnn, ...prev]);
    setShowForm(false);
    setTitle("");
    setContent("");
  };

  const handleApprove = (id: string) => {
    setAnnouncements((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approved_by: user?.id || "usr-1" } : a))
    );
  };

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
        {announcements.map((ann) => (
          <Card key={ann.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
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
                {ann.approved_by ? (
                  <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-800 px-2.5 py-1 rounded-full font-medium shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Disahkan
                  </span>
                ) : canApprove ? (
                  <Button size="sm" variant="outline" onClick={() => handleApprove(ann.id)}>
                    Sahkan Pengumuman
                  </Button>
                ) : (
                  <span className="text-xs bg-yellow-100 text-yellow-800 px-2.5 py-1 rounded-full font-medium">
                    Draft
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{ann.content}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
