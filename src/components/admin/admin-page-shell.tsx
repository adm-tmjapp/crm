import styles from "./admin-design.module.css";

export function AdminPageShell({
  title,
  description,
  variant,
  children
}: Readonly<{
  title: string;
  description: string;
  variant?: "operational";
  children: React.ReactNode;
}>) {
  if (variant === "operational") {
    return (
      <div className={styles.page}>
        <div className={styles.pageHeading}>
          <div>
            <p className={styles.eyebrow}>Gestão operacional</p>
            <h1>{title}</h1>
            <p className={styles.description}>{description}</p>
          </div>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white xl:text-[28px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[#8ea0bd]">{description}</p>
      </div>
      {children}
    </div>
  );
}
