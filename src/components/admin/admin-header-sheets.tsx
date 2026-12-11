"use client";

import { useEffect, useRef, useState } from "react";
import { MaterialIcon } from "@/components/admin/material-icon";

type OpenSheet = "notifications" | "messages" | null;

type AdminNotification = {
  id: number;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  icon: string;
};

const initialNotifications: AdminNotification[] = [
  {
    id: 1,
    title: "Novo motorista aguardando aprovação",
    description: "Carlos Mendes enviou os documentos para análise.",
    time: "Há 5 min",
    unread: true,
    icon: "person"
  },
  {
    id: 2,
    title: "Veículo cadastrado",
    description: "Um novo veículo foi adicionado à fila de validação.",
    time: "Há 28 min",
    unread: true,
    icon: "directions_car"
  },
  {
    id: 3,
    title: "Pagamento processado",
    description: "O repasse semanal foi concluído com sucesso.",
    time: "Ontem",
    unread: false,
    icon: "payments"
  }
];

const notificationsStorageKey = "tmjapp_admin_notifications";

const conversations = [
  { id: 1, name: "Mariana Souza", role: "Motorista", preview: "Preciso de ajuda com meu cadastro.", time: "10:42" },
  { id: 2, name: "Rafael Lima", role: "Passageiro", preview: "Obrigado pelo atendimento!", time: "09:18" },
  { id: 3, name: "Suporte TMJApp", role: "Equipe interna", preview: "A atualização foi concluída.", time: "Ontem" }
];

export function AdminHeaderSheets() {
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const [notifications, setNotifications] = useState<AdminNotification[]>(() => {
    if (typeof window === "undefined") return initialNotifications;

    try {
      const stored = window.localStorage.getItem(notificationsStorageKey);
      return stored ? JSON.parse(stored) : initialNotifications;
    } catch {
      return initialNotifications;
    }
  });
  const [activeConversation, setActiveConversation] = useState(conversations[0]);
  const [message, setMessage] = useState("");
  const [sentMessages, setSentMessages] = useState<string[]>([]);
  const panelRef = useRef<HTMLElement>(null);
  const unreadCount = notifications.filter((item) => item.unread).length;

  useEffect(() => {
    window.localStorage.setItem(notificationsStorageKey, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    if (!openSheet) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenSheet(null);
    }

    document.addEventListener("keydown", handleKeyDown);
    panelRef.current?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [openSheet]);

  function submitMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextMessage = message.trim();
    if (!nextMessage) return;
    setSentMessages((current) => [...current, nextMessage]);
    setMessage("");
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenSheet("notifications")}
          aria-label={`Abrir notificações${unreadCount ? `, ${unreadCount} não lidas` : ""}`}
          className="relative grid h-11 w-11 place-items-center rounded-lg text-[color:var(--tmj-muted)] transition hover:text-[color:var(--tmj-navy)] focus:outline-none focus:ring-2 focus:ring-[#cf2f7d]/70"
        >
          <MaterialIcon name="notifications" className="h-7 w-7" />
          {unreadCount ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--tmj-action)] px-1 text-[9px] font-bold text-white">
              {unreadCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setOpenSheet("messages")}
          aria-label="Abrir mensagens"
          className="grid h-11 w-11 place-items-center rounded-lg text-[color:var(--tmj-muted)] transition hover:text-[color:var(--tmj-navy)] focus:outline-none focus:ring-2 focus:ring-[#cf2f7d]/70"
        >
          <MaterialIcon name="chat" className="h-7 w-7" />
        </button>
      </div>

      {openSheet ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Fechar painel"
            onClick={() => setOpenSheet(null)}
            className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-[2px]"
          />
          <aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${openSheet}-sheet-title`}
            className="relative flex h-full w-full max-w-[460px] flex-col border-l border-[color:var(--tmj-border)] bg-white shadow-xl outline-none"
          >
            <div className="flex items-center justify-between border-b border-[color:var(--tmj-border)] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--tmj-action)]">
                  Central administrativa
                </p>
                <h2 id={`${openSheet}-sheet-title`} className="mt-1 text-xl font-bold text-[color:var(--tmj-navy)]">
                  {openSheet === "notifications" ? "Notificações" : "Mensagens"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenSheet(null)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--tmj-border)] text-[color:var(--tmj-muted)] transition hover:bg-[#eef3f8] hover:text-[color:var(--tmj-navy)]"
              >
                <MaterialIcon name="close" className="h-5 w-5" />
              </button>
            </div>

            {openSheet === "notifications" ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex items-center justify-between px-6 py-4">
                  <span className="text-sm text-[color:var(--tmj-muted)]">{unreadCount} não lidas</span>
                  <button
                    type="button"
                    onClick={() => setNotifications((items) => items.map((item) => ({ ...item, unread: false })))}
                    disabled={!unreadCount}
                    className="text-sm font-semibold text-[color:var(--tmj-action)] transition hover:text-[#a9105c] disabled:cursor-default disabled:opacity-40"
                  >
                    Marcar todas como lidas
                  </button>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-6">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, unread: false } : item))}
                      className={`flex w-full gap-4 rounded-[18px] border p-4 text-left transition hover:border-[#cf2f7d]/35 ${notification.unread ? "border-[#cf2f7d]/25 bg-[#fce9f2]" : "border-[color:var(--tmj-border)] bg-white"}`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#fce9f2] text-[#a9105c]">
                        <MaterialIcon name={notification.icon} className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="font-semibold text-[color:var(--tmj-navy)]">{notification.title}</span>
                          {notification.unread ? <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--tmj-action)]" /> : null}
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-[color:var(--tmj-muted)]">{notification.description}</span>
                        <span className="mt-2 block text-xs text-[color:var(--tmj-muted)]">{notification.time}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="border-b border-[color:var(--tmj-border)] p-4">
                  <label className="relative block">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--tmj-muted)]"><MaterialIcon name="search" className="h-5 w-5" /></span>
                    <input aria-label="Pesquisar conversas" placeholder="Pesquisar conversas..." className="w-full rounded-xl border border-[color:var(--tmj-border)] bg-white py-3 pl-12 pr-4 text-sm text-[color:var(--tmj-navy)] outline-none placeholder:text-[color:var(--tmj-muted)] focus:border-[#cf2f7d]/55" />
                  </label>
                </div>
                <div className="max-h-[215px] overflow-y-auto border-b border-[color:var(--tmj-border)] p-3">
                  {conversations.map((conversation) => (
                    <button key={conversation.id} type="button" onClick={() => { setActiveConversation(conversation); setSentMessages([]); }} className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${activeConversation.id === conversation.id ? "bg-[#fce9f2]" : "hover:bg-[#eef3f8]"}`}>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eef3f8] text-[#264c79]"><MaterialIcon name="person" className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><strong className="truncate text-sm text-[color:var(--tmj-navy)]">{conversation.name}</strong><small className="text-[color:var(--tmj-muted)]">{conversation.time}</small></span><span className="mt-1 block truncate text-xs text-[color:var(--tmj-muted)]">{conversation.preview}</span></span>
                    </button>
                  ))}
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="border-b border-[color:var(--tmj-border)] px-5 py-3"><p className="font-semibold text-[color:var(--tmj-navy)]">{activeConversation.name}</p><p className="text-xs text-[color:var(--tmj-muted)]">{activeConversation.role}</p></div>
                  <div className="flex-1 space-y-3 overflow-y-auto p-5">
                    <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-[#eef3f8] px-4 py-3 text-sm leading-5 text-[color:var(--tmj-muted)]">{activeConversation.preview}</div>
                    {sentMessages.map((sentMessage, index) => <div key={`${sentMessage}-${index}`} className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-[var(--tmj-action)] px-4 py-3 text-sm leading-5 text-white">{sentMessage}</div>)}
                  </div>
                  <form onSubmit={submitMessage} className="flex gap-3 border-t border-[color:var(--tmj-border)] p-4">
                    <input value={message} onChange={(event) => setMessage(event.target.value)} aria-label="Digite sua mensagem" placeholder="Digite uma mensagem..." className="min-w-0 flex-1 rounded-xl border border-[color:var(--tmj-border)] bg-white px-4 py-3 text-sm text-[color:var(--tmj-navy)] outline-none placeholder:text-[color:var(--tmj-muted)] focus:border-[#cf2f7d]/55" />
                    <button type="submit" disabled={!message.trim()} className="rounded-xl bg-[var(--tmj-action)] px-5 text-sm font-bold text-white transition hover:bg-[var(--tmj-action-hover)] disabled:cursor-not-allowed disabled:opacity-40">Enviar</button>
                  </form>
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : null}
    </>
  );
}
