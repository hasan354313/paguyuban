"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Bell, Moon, Sun, LogOut, Megaphone, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { mockAnnouncements } from "@/lib/mock-data";
import { type Announcement } from "@/lib/types";
import { cn, getInitials, formatDateTime } from "@/lib/utils";
import { SidebarTrigger } from "./sidebar";

const getReadStorageKey = (userId?: string) =>
  `paguyuban_read_announcements_${userId || "guest"}`;

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [isDark, setIsDark] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>(mockAnnouncements);
  const [readIds, setReadIds] = useState<string[]>([]);

  const loadReadIds = useCallback(() => {
    try {
      const raw = localStorage.getItem(getReadStorageKey(user?.id));
      const parsed = raw ? JSON.parse(raw) : [];
      setReadIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setReadIds([]);
    }
  }, [user?.id]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("paguyuban_theme");
      const shouldBeDark =
        savedTheme === "dark" ||
        (!savedTheme && document.documentElement.classList.contains("dark"));
      document.documentElement.classList.toggle("dark", shouldBeDark);
      setIsDark(shouldBeDark);
    } catch {}
  }, []);

  useEffect(() => {
    loadReadIds();
    const onReadSync = () => loadReadIds();
    window.addEventListener("paguyuban:announcements-read", onReadSync);
    return () => window.removeEventListener("paguyuban:announcements-read", onReadSync);
  }, [loadReadIds]);

  useEffect(() => {
    fetch("/api/pengumuman")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.announcements)) {
          setAnnouncements(data.announcements);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const unreadAnnouncements = announcements.filter(
    (ann) => Boolean(ann.approved_by) && !readIds.includes(ann.id)
  );
  const unreadCount = unreadAnnouncements.length;

  const markAsRead = (idsToAdd: string[]) => {
    if (idsToAdd.length === 0) return;
    setReadIds((prev) => {
      const next = Array.from(new Set([...prev, ...idsToAdd]));
      try {
        localStorage.setItem(getReadStorageKey(user?.id), JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleClickAnnouncement = (annId: string) => {
    markAsRead([annId]);
    setShowNotifications(false);
    router.push("/pengumuman");
  };

  const handleMarkAllRead = () => {
    markAsRead(unreadAnnouncements.map((a) => a.id));
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("paguyuban_theme", nextDark ? "dark" : "light");
    } catch {}
  };

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
    window.location.replace("/login");
  };

  return (
    <>
      {(showNotifications || showUserMenu) && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => {
            setShowNotifications(false);
            setShowUserMenu(false);
          }}
        />
      )}
      <header className="sticky top-0 z-30 h-16 bg-background/95 backdrop-blur-sm border-b border-border flex items-center justify-between gap-2 px-3 sm:px-4 lg:px-6 print:hidden">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <SidebarTrigger onClick={onMenuClick} />
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold text-foreground truncate">
              Paguyuban Bukit Tentrem
            </h2>
            <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
              {user ? `Halo, ${user.full_name}` : "Dashboard Paguyuban"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Theme Toggle */}
        <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Toggle theme">
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>

        {/* Notifications */}
        <div className="relative">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowUserMenu(false);
            }}
            aria-label="Notifikasi"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] rounded-full flex items-center justify-center font-bold">
                {unreadCount}
              </span>
            )}
          </Button>
          {showNotifications && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-80 max-w-sm bg-popover border border-border rounded-xl shadow-lg z-50">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-primary" />
                  Notifikasi Pengumuman
                </h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto">
                {unreadAnnouncements.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                    Tidak ada pengumuman baru. Semua pengumuman sudah terbaca.
                  </div>
                ) : (
                  unreadAnnouncements.map((ann) => (
                    <button
                      type="button"
                      key={ann.id}
                      onClick={() => handleClickAnnouncement(ann.id)}
                      className="w-full text-left px-4 py-3 border-b border-border last:border-0 hover:bg-accent transition-colors bg-primary/5"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{ann.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                            {ann.content}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {formatDateTime(ann.published_at)}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            aria-label="Menu pengguna"
          >
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
              {user ? getInitials(user.full_name) : "?"}
            </div>
          </button>
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-popover border border-border rounded-lg shadow-lg py-1 z-50">
              <div className="px-3 py-2 border-b border-border">
                <p className="text-sm font-medium">{user?.full_name}</p>
                <p className="text-xs text-muted-foreground">{user?.username || user?.email}</p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 text-sm text-destructive hover:bg-accent transition-colors flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Explicit Logout Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
    </>
  );
}
