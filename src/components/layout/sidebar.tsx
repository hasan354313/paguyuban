"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Wallet, QrCode, Package, Users, Megaphone, Shield,
  UserCircle, ChevronDown, ChevronRight, Menu, X, BarChart3, Receipt,
  BookOpen, CheckCircle, List, ScanLine, Calendar, Printer, Archive,
  ArrowLeftRight, UserCog, ArrowRightLeft, FileSearch, Home, ClipboardCheck, AlertTriangle, FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getRoleName, getRoleBadgeColor, getInitials } from "@/lib/utils";
import { NAV_ITEMS, APP_NAME, APP_SHORT_NAME, APP_EST } from "@/lib/constants";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand-logo";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Wallet, QrCode, Package, Users, Megaphone, Shield,
  UserCircle, BarChart3, Receipt, BookOpen, CheckCircle, List, ScanLine,
  Calendar, Printer, Archive, ArrowLeftRight, UserCog, ArrowRightLeft,
  FileSearch, Home, ClipboardCheck, AlertTriangle, FileText,
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleExpanded = (href: string) => {
    setExpandedItems((prev) =>
      prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]
    );
  };

  const filteredItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role)
  );

  // Auto-expand menu induk yang sedang aktif saat berpindah halaman
  useEffect(() => {
    const activeParent = NAV_ITEMS.find(
      (item) =>
        item.children &&
        (pathname === item.href || pathname.startsWith(item.href + "/"))
    );
    if (activeParent) {
      setExpandedItems((prev) =>
        prev.includes(activeParent.href) ? prev : [...prev, activeParent.href]
      );
    }
  }, [pathname]);

  // Tutup drawer dengan tombol Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Overlay for mobile & tablet */}
      <div
        aria-hidden={!isOpen}
        className={cn(
          "fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden transition-opacity duration-300",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[82vw] max-w-[18rem] lg:w-72 bg-sidebar border-r border-border will-change-transform transform transition-transform duration-300 ease-out lg:translate-x-0 lg:static lg:z-auto flex flex-col print:hidden",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo / Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-border shrink-0">
          <Link href="/dashboard" onClick={onClose} className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <h1 className="text-xs font-bold text-foreground leading-tight truncate">
                Paguyuban Bukit Tentrem
              </h1>
              <p className="text-[10px] text-muted-foreground truncate">
                {APP_SHORT_NAME} • {APP_EST}
              </p>
            </div>
          </Link>
          <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* User Info */}
        {user && (
          <div className="px-4 py-4 border-b border-border shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                {getInitials(user.full_name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.full_name}</p>
                <span className={cn("inline-block text-[10px] px-2 py-0.5 rounded-full font-medium mt-0.5", getRoleBadgeColor(user.role))}>
                  {getRoleName(user.role)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-1">
            {filteredItems.map((item) => {
              const Icon = iconMap[item.icon] || LayoutDashboard;
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              const isExpanded = expandedItems.includes(item.href);
              const hasChildren = item.children && item.children.length > 0;

              return (
                <li key={item.href}>
                  {hasChildren ? (
                    <>
                      <button
                        onClick={() => toggleExpanded(item.href)}
                        className={cn(
                          "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                          isActive
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="flex-1 text-left">{item.title}</span>
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                      {isExpanded && item.children && (
                        <ul className="mt-1 ml-4 pl-3 border-l border-border space-y-1">
                          {item.children
                            .filter((child) => {
                              const childRoles = (child as { roles?: string[] }).roles;
                              return !childRoles || (user && childRoles.includes(user.role));
                            })
                            .map((child) => {
                            const ChildIcon = iconMap[child.icon] || List;
                            const childActive = pathname === child.href;
                            return (
                              <li key={child.href}>
                                <Link
                                  href={child.href}
                                  onClick={onClose}
                                  className={cn(
                                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                                    childActive
                                      ? "bg-primary/10 text-primary font-medium"
                                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                  )}
                                >
                                  <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                                  <span>{child.title}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-border shrink-0">
          <p className="text-[10px] text-muted-foreground text-center">
            {APP_NAME} v1.0
          </p>
        </div>
      </aside>
    </>
  );
}

export function SidebarTrigger({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClick}>
      <Menu className="w-5 h-5" />
    </Button>
  );
}
