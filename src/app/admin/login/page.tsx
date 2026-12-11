"use client";

import Image from "next/image";
import styles from "@/components/admin/admin-design.module.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { MaterialIcon } from "@/components/admin/material-icon";
import { getAdminSession, hasAdminAccess } from "@/lib/auth";
import { loginAdmin } from "@/services/admin-auth-service";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const session = getAdminSession();
    if (hasAdminAccess(session)) {
      router.replace("/admin");
    }
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      await loginAdmin({ email, password, remember });
      router.replace("/admin");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Falha ao autenticar."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={`flex min-h-screen flex-col ${styles.theme}`}>
      <header className={styles.loginBrand}>
        <Image src="/assets/tmj-admin-logo.png" width={40} height={40} alt="" />
        <div><strong>TMJApp</strong><p>Portal Administrativo</p></div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div className={styles.loginCard}>
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight">Entrar no portal</h1>
            <p className="mt-1 text-sm text-[color:var(--tmj-muted)]">Acesse com sua conta administrativa.</p>
          </div>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="admin-email" className="mb-2 block text-[12px] font-semibold uppercase tracking-[0.04em] text-[color:var(--tmj-muted)]">
                  E-mail
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--tmj-muted)]">
                    <MaterialIcon name="mail" className="h-[20px] w-[20px]" />
                  </span>
                  <input
                    id="admin-email"
                    autoComplete="username"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="seu@email.com"
                    className="w-full rounded-[14px] border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] py-3.5 pl-11 pr-4 text-[15px] text-[color:var(--tmj-navy)] outline-none transition placeholder:text-[color:var(--tmj-muted)] focus:border-[#c62f78]/60 focus:ring-1 focus:ring-[#c62f78]/35"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-4">
                  <label htmlFor="admin-password" className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[color:var(--tmj-muted)]">
                    Senha
                  </label>
                  <Link
                    href="#"
                    className="text-[12px] font-medium text-[#a9105c] hover:underline"
                  >
                    Esqueci minha senha
                  </Link>
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--tmj-muted)]">
                    <MaterialIcon name="lock" className="h-[20px] w-[20px]" />
                  </span>
                  <input
                    id="admin-password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-[14px] border border-[color:var(--tmj-border)] bg-[var(--tmj-bg)] py-3.5 pl-11 pr-12 text-[15px] text-[color:var(--tmj-navy)] outline-none transition placeholder:text-[color:var(--tmj-muted)] focus:border-[#c62f78]/60 focus:ring-1 focus:ring-[#c62f78]/35"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--tmj-muted)] transition hover:text-[#a9105c]"
                    aria-label="Alternar visibilidade da senha"
                    aria-pressed={showPassword}
                  >
                    <MaterialIcon
                      name={showPassword ? "visibility_off" : "visibility"}
                      className="h-[20px] w-[20px]"
                    />
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-3 pt-1 text-[12px] font-medium uppercase tracking-[0.04em] text-[color:var(--tmj-muted)]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="h-4 w-4 rounded-[4px] border-[#526176] bg-transparent accent-[#c4146b] text-[#a9105c] focus:ring-[#c62f78]/40"
                />
                Lembrar acesso
              </label>

              {error ? (
                <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-800">
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-[14px] bg-[var(--tmj-action)] py-4 text-[17px] font-semibold text-white shadow-[0_10px_30px_rgba(198,47,120,0.34)] transition hover:bg-[var(--tmj-action-hover)] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? "Entrando..." : "Entrar no Portal"}
              </button>
            </form>
          <p className="mt-5 text-center text-sm text-[color:var(--tmj-muted)]">
            Precisa de ajuda?{" "}
            <a href="#" className="font-semibold text-[#a9105c] hover:underline">Contate o suporte</a>
          </p>
        </div>
      </div>
    </main>
  );
}
