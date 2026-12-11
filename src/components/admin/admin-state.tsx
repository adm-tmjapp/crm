import styles from "./admin-design.module.css";

export function AdminErrorState({ message, light }: { message: string; light?: boolean }) {
  if (light) return <div role="alert" className={styles.error}>{message}</div>;
  return (
    <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-sm text-red-100">
      {message}
    </div>
  );
}

export function AdminLoadingState({ label, light }: { label: string; light?: boolean }) {
  if (light) return <div role="status" className={styles.notice}>{label}</div>;
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] px-5 py-10 text-center text-[#8ea0bd]">
      {label}
    </div>
  );
}

export function AdminEmptyState({ label, light }: { label: string; light?: boolean }) {
  if (light) return <div role="status" className={styles.notice}>{label}</div>;
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] px-5 py-10 text-center text-[#8ea0bd]">
      {label}
    </div>
  );
}
