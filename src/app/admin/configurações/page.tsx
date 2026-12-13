import Link from "next/link";
import { MaterialIcon } from "@/components/admin/material-icon";
import styles from "@/components/admin/admin-governance.module.css";

const groups = [
  { title: "Operação de corridas", description: "Organize o que o passageiro pode solicitar e como o preço é calculado.", links: [
    { label: "Tarifas", description: "Valores de partida, por quilômetro e taxas aplicadas à corrida.", href: "/admin/tarifas", icon: "payments" },
    { label: "Tipos de viagem", description: "Categorias disponíveis no app e suas tarifas vinculadas.", href: "/admin/produtos", icon: "directions_car" }
  ] },
  { title: "Financeiro", description: "Acesse as regras de recebimento e acompanhe transações.", links: [
    { label: "Pagamentos", description: "Consulte transações e regras de Pix e cartão.", href: "/admin/pagamentos", icon: "account_balance_wallet" }
  ] },
  { title: "Controle administrativo", description: "Consulte as ações administrativas registradas pelo sistema.", links: [
    { label: "Auditoria", description: "Veja quem realizou cada ação, quando ocorreu e qual registro foi afetado.", href: "/admin/auditoria", icon: "fact_check" },
    { label: "Documentos dos apps", description: "Edite e publique políticas e termos do Passageiro e do Motorista.", href: "/admin/configurações/documentos", icon: "description" }
  ] }
];

export default function AdminSettingsPage() {
  return <div className={styles.page}>
    <header className={styles.hero}>
      <span className={styles.kicker}>ADMINISTRAÇÃO TMJ</span>
      <h1>Configurações</h1>
      <p>Acesse as áreas de gestão do painel sem misturar as regras de cada módulo.</p>
    </header>
    <div className={styles.groups}>{groups.map((group, index) =>
      <section key={group.title} className={styles.panel} aria-labelledby={`grupo-${index}`}>
        <header className={styles.panelHead}>
          <h2 id={`grupo-${index}`}>{group.title}</h2>
          <p>{group.description}</p>
        </header>
        <div className={styles.cards}>{group.links.map((link) =>
          <Link key={link.href} href={link.href} className={styles.card}>
            <span className={styles.icon}><MaterialIcon name={link.icon} /></span>
            <span><strong>{link.label}</strong><span>{link.description}</span></span>
            <span aria-hidden="true" className={styles.arrow}>→</span>
          </Link>
        )}</div>
      </section>
    )}</div>
  </div>;
}
