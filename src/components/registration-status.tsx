"use client";

import { useEffect, useState } from "react";
import { getApiUrl } from "@/lib/api";

const driverMessages = {
  open: "Você já pode iniciar o cadastro no TMJ Motorista. Depois, siga as etapas de análise.",
  invite_only: "O cadastro está disponível por convite. Se recebeu seu código, informe-o no TMJ Motorista.",
  paused: "Novos cadastros de motoristas estão pausados no momento.",
};
const passengerMessages: typeof driverMessages = {
  open: "Você já pode iniciar o cadastro no TMJ Passageiro.",
  invite_only: "O cadastro está disponível por convite. Se recebeu seu código, informe-o no TMJ Passageiro.",
  paused: "Novos cadastros de passageiros estão pausados no momento.",
};
type Mode = keyof typeof driverMessages;

export function RegistrationStatus({ role }: { role: "driver" | "passenger" }) {
  const messages = role === "driver" ? driverMessages : passengerMessages;
  const [mode, setMode] = useState<Mode>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(getApiUrl(`/auth/registration/${role}`), { signal: controller.signal, cache: "no-store" })
      .then(response => { if (response.ok) return response.json(); })
      .then(payload => {
        const value = payload?.data?.mode;
        if (!controller.signal.aborted && (value === "open" || value === "invite_only" || value === "paused")) setMode(value);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [role]);
  return <p className="mt-2 max-w-md text-sm leading-7 text-white/70" aria-live="polite">
    {mode ? messages[mode] : `Consulte a disponibilidade de cadastro no aplicativo TMJ ${role === "driver" ? "Motorista" : "Passageiro"}.`}
  </p>;
}
