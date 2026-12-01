"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Home, KeyRound, User as UserIcon, Lock, ArrowLeft, Eye, EyeOff,
  AlertCircle, CheckCircle2, ShieldCheck
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { DEFAULT_WARGA_PASSWORD } from "@/lib/constants";

const DEMO_ACCOUNTS = [
  { label: "Ketua", username: "budi.santoso.a01" },
  { label: "Wakil", username: "siti.rahayu.a02" },
  { label: "Sekretaris", username: "ahmad.fauzi.a03" },
  { label: "Bendahara", username: "rudi.hartono.a05" },
  { label: "Inventaris", username: "eko.prasetyo.a07" },
  { label: "Warga", username: "sri.wahyuni.a08" },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [identifier, setIdentifier] = useState("budi.santoso.a01");
  const [password, setPassword] = useState(DEFAULT_WARGA_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Reset password OTP state
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [otpChannel, setOtpChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const ok = await login(identifier, password);
      if (ok) {
        router.push("/dashboard");
      } else {
        setErrorMsg("Username/Email atau password tidak sesuai. Pastikan akun sudah dibuat oleh Ketua.");
      }
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghubungi server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      if (!otpSent) {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "request_otp",
            identifier: resetIdentifier,
            channel: otpChannel,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Gagal mengirim OTP");
          return;
        }
        setOtpSent(true);
        if (data.devOtpPreview) setDevOtpHint(data.devOtpPreview);
        setSuccessMsg(`Kode OTP telah dikirim via ${otpChannel === "whatsapp" ? "WhatsApp" : "Email"}.`);
      } else {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm_reset",
            identifier: resetIdentifier,
            otp: otpCode,
            new_password: newPassword,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Kode OTP tidak valid");
          return;
        }
        setSuccessMsg("Password berhasil diperbarui! Silakan login dengan password baru Anda.");
        setMode("login");
        setOtpSent(false);
        setOtpCode("");
        setNewPassword("");
        setDevOtpHint(null);
      }
    } catch {
      setErrorMsg("Gagal memproses permintaan reset password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-background to-slate-100 dark:from-slate-950 dark:via-background dark:to-slate-900 p-4">
      <div className="w-full max-w-md space-y-4">
        <Card className="shadow-xl border-border/80">
          <CardHeader className="text-center space-y-2 pb-4">
            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto shadow-sm">
              <Home className="w-6 h-6 text-primary-foreground" />
            </div>
            <CardTitle className="text-xl font-bold">Paguyuban Dashboard</CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Masuk untuk mengakses kas, jimpitan ronda & inventaris perumahan"
                : "Reset Password Mandiri via WhatsApp / Email OTP"}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMsg && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg p-3 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-lg p-3 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === "login" ? (
              <>
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Username / Email</label>
                    <div className="relative mt-1">
                      <UserIcon className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                      <Input
                        type="text"
                        required
                        placeholder="Contoh: budi.santoso.a01"
                        className="pl-9"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Password</label>
                    <div className="relative mt-1">
                      <Lock className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        required
                        placeholder="Masukkan password..."
                        className="pl-9 pr-10"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      Password default warga: <code className="font-mono font-semibold">{DEFAULT_WARGA_PASSWORD}</code>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="text-primary hover:underline font-medium"
                    >
                      Lupa Password?
                    </button>
                  </div>

                  <Button type="submit" className="w-full h-11" disabled={isLoading}>
                    {isLoading ? "Memverifikasi..." : "Masuk ke Dashboard"}
                  </Button>
                </form>

                {/* Quick Demo Account Selector */}
                <div className="pt-4 border-t border-border space-y-2">
                  <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                    Isi Cepat Akun Demo (Password: {DEFAULT_WARGA_PASSWORD})
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <Button
                        key={acc.username}
                        type="button"
                        size="sm"
                        variant={identifier === acc.username ? "default" : "outline"}
                        className="text-xs h-8"
                        onClick={() => {
                          setIdentifier(acc.username);
                          setPassword(DEFAULT_WARGA_PASSWORD);
                          setErrorMsg(null);
                        }}
                      >
                        {acc.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Username / Email / No. WhatsApp Terdaftar
                  </label>
                  <Input
                    required
                    disabled={otpSent}
                    placeholder="Contoh: budi.santoso.a01 atau 0812..."
                    className="mt-1"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">Saluran OTP</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <Button
                      type="button"
                      size="sm"
                      disabled={otpSent}
                      variant={otpChannel === "whatsapp" ? "default" : "outline"}
                      onClick={() => setOtpChannel("whatsapp")}
                    >
                      WhatsApp OTP
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={otpSent}
                      variant={otpChannel === "email" ? "default" : "outline"}
                      onClick={() => setOtpChannel("email")}
                    >
                      Email OTP
                    </Button>
                  </div>
                </div>

                {otpSent && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    {devOtpHint && (
                      <p className="text-xs text-muted-foreground bg-muted p-2 rounded">
                        Mode Dev — Kode OTP: <strong className="font-mono">{devOtpHint}</strong>
                      </p>
                    )}
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Kode OTP (6 Digit)</label>
                      <Input
                        required
                        placeholder="Masukkan 6 digit OTP..."
                        className="mt-1 font-mono"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Password Baru</label>
                      <Input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Minimal 6 karakter..."
                        className="mt-1"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={isLoading}>
                  <KeyRound className="w-4 h-4" />
                  {isLoading
                    ? "Memproses..."
                    : otpSent
                    ? "Konfirmasi Reset Password"
                    : "Kirim Kode OTP"}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setMode("login");
                    setOtpSent(false);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                >
                  <ArrowLeft className="w-4 h-4" /> Kembali ke Login
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
