"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MobileBottomNav } from "@/components/layout/mobile-nav";
import { useAuth } from "@/contexts/auth-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  return (
    <div className="flex h-[100dvh] min-h-screen overflow-hidden print:h-auto print:overflow-visible">
      <Suspense fallback={<div className="w-72 hidden lg:block border-r border-border bg-sidebar print:hidden" />}>
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </Suspense>
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden print:overflow-visible">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 lg:p-6 pb-20 md:pb-6 bg-muted/30 print:overflow-visible print:p-0 print:bg-white">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
        <Suspense fallback={null}>
          <MobileBottomNav onOpenMenu={() => setSidebarOpen(true)} />
        </Suspense>
      </div>
    </div>
  );
}
