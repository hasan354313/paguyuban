"use client";

import React, { useState, useEffect } from "react";
import { FileSearch, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { mockAuditLogs, mockUsers } from "@/lib/mock-data";
import { type AuditLog, type User } from "@/lib/types";
import { formatDateTime, getRoleName } from "@/lib/utils";

export default function AuditLogPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [logs, setLogs] = useState<AuditLog[]>(mockAuditLogs);
  const [users, setUsers] = useState<User[]>(mockUsers);

  useEffect(() => {
    fetch("/api/pengurus")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.auditLogs?.length) setLogs(data.auditLogs);
        if (data?.users?.length) setUsers(data.users);
      })
      .catch(() => {});
  }, []);

  const getUser = (uid: string) => users.find((u) => u.id === uid);

  const filtered = logs.filter((log) => {
    if (!searchQuery) return true;
    const u = getUser(log.user_id);
    const q = searchQuery.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.table_name.toLowerCase().includes(q) ||
      u?.full_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Audit Trail</h1>
          <p className="text-sm text-muted-foreground">
            Jejak aktivitas otomatis setiap penambahan, perubahan, persetujuan, atau pergantian jabatan
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Cari aksi, tabel, atau nama..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-primary" />
            Log Aktivitas Sistem ({filtered.length})
          </CardTitle>
          <CardDescription>Membedakan aksi antar pengurus (misal Bendahara 1 vs Bendahara 2)</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((log) => {
              const actor = getUser(log.user_id);
              return (
                <div key={log.id} className="rounded-xl border border-border p-3.5 space-y-1.5 bg-background">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{actor?.full_name || log.user_id}</span>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-secondary">
                      {log.action}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(log.created_at)} • {actor ? getRoleName(actor.role) : "-"}
                  </p>
                  <p className="text-xs font-mono text-foreground/90 break-all">
                    {log.table_name} #{log.record_id}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {JSON.stringify(log.new_values)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Waktu</th>
                  <th className="pb-3 px-2 font-medium">Aktor</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Aksi</th>
                  <th className="pb-3 px-2 font-medium whitespace-nowrap">Tabel / Record</th>
                  <th className="pb-3 px-2 font-medium">Detail Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((log) => {
                  const actor = getUser(log.user_id);
                  return (
                    <tr key={log.id} className="hover:bg-muted/50">
                      <td className="py-3 px-2 whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3 px-2">
                        <p className="font-medium">{actor?.full_name || log.user_id}</p>
                        <p className="text-[11px] text-muted-foreground">{actor ? getRoleName(actor.role) : ""}</p>
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-secondary">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-mono text-xs whitespace-nowrap">
                        {log.table_name} #{log.record_id}
                      </td>
                      <td className="py-3 px-2 text-xs text-muted-foreground max-w-xs truncate">
                        {JSON.stringify(log.new_values)}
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
