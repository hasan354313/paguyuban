"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Wallet, QrCode, Package, Menu } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export function MobileBottomNav({ onOpenMenu }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return null;

  const isWarga = user.role === "warga";
  const kasHref = isWarga ? "/kas/iuran" : "/kas";
  const kasLabel = isWarga ? "Iuran" : "Kas";

  const items = [
    {
      label: "Beranda",
      href: "/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      label: kasLabel,
      href: kasHref,
      icon: Wallet,
      active: pathname.startsWith("/kas"),
    },
    {
      label: "Jimpitan",
      href: "/jimpitan",
      icon: QrCode,
      active: pathname.startsWith("/jimpitan"),
    },
    {
      label: "Inventaris",
      href: "/inventaris",
      icon: Package,
      active: pathname.startsWith("/inventaris"),
    },
  ];

  return (
    <nav
      aria-label="Navigasi cepat mobile"
      className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-background/95 backdrop-blur-md border-t border-border print:hidden"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition-colors active:scale-95",
                item.active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("w-5 h-5", item.active && "stroke-[2.25]")} />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors active:scale-95"
        >
          <Menu className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
