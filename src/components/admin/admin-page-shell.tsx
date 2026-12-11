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
  return (
    <div className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>{variant === "operational" ? "Gestão operacional" : "Portal administrativo"}</p>
          <h1>{title}</h1>
          <p className={styles.description}>{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
