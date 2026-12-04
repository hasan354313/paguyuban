import React from "react";
import { APP_NAME, APP_SHORT_NAME, APP_ADDRESS, APP_EST, APP_LOGO_PATH } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  xs: "w-6 h-6",
  sm: "w-9 h-9",
  md: "w-12 h-12",
  lg: "w-16 h-16",
  xl: "w-20 h-20",
};

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  return (
    <div
      className={cn(
        "rounded-full bg-white border border-border/80 overflow-hidden shrink-0 flex items-center justify-center shadow-xs",
        sizeMap[size],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={APP_LOGO_PATH}
        alt={`Logo ${APP_NAME}`}
        className="w-full h-full object-contain scale-105"
      />
    </div>
  );
}

interface DocumentHeaderProps {
  documentTitle?: string;
  documentSubtitle?: string;
  className?: string;
}

export function DocumentHeader({
  documentTitle,
  documentSubtitle,
  className,
}: DocumentHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 border-b-2 border-foreground/80 pb-3 mb-4",
        className
      )}
    >
      <BrandLogo size="lg" />
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {APP_SHORT_NAME} • {APP_EST}
        </p>
        <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight text-foreground">
          {APP_NAME}
        </h2>
        <p className="text-xs text-muted-foreground">{APP_ADDRESS}</p>
        {documentTitle && (
          <p className="text-xs font-bold text-primary mt-1">
            {documentTitle}
            {documentSubtitle ? ` — ${documentSubtitle}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
