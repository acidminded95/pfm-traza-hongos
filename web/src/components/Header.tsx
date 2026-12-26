"use client";
// Header (README): navegación según el rol, estado de la cartera y aviso de red equivocada.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABEL, type Role } from "@/contracts/config";
import { useWallet } from "@/hooks/useWallet";
import { short } from "@/lib/api";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M5 15c2-7 20-7 22 0z" fill="currentColor" />
      <path d="M16 15v6M16 21c-3 2-6 3-9 7M16 21c3 2 6 3 9 7M16 21v7" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Header() {
  const { account, role, approved, isAdmin, connect, disconnect, connecting, wrongNetwork, switchNetwork, error } = useWallet();
  const path = usePathname();
  const links = [
    { href: "/dashboard", label: "Panel", show: Boolean(account) && (approved || isAdmin) },
    { href: "/tokens", label: "Lotes", show: Boolean(account) && approved },
    { href: "/transfers", label: "Transferencias", show: Boolean(account) && approved },
    { href: "/trace", label: "Trazar", show: true },
    { href: "/admin", label: "Admin", show: isAdmin },
    { href: "/profile", label: "Perfil", show: Boolean(account) },
  ].filter((l) => l.show);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg text-ink" style={{ fontFamily: "var(--font-display)" }}>
          <Logo className="h-6 w-6 text-accent" /> Micelio
        </Link>
        <nav aria-label="Principal" className="flex flex-1 flex-wrap gap-4 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={path.startsWith(l.href) ? "text-accent" : "text-muted hover:text-ink"}>
              {l.label}
            </Link>
          ))}
        </nav>
        {account && (isAdmin || role) && (
          <span className="hidden text-xs text-warm md:inline" data-testid="role-badge">
            ● {isAdmin ? "Administrador" : `${ROLE_LABEL[role as Role] ?? role}${approved ? "" : " (pendiente)"}`}
          </span>
        )}
        {account ? (
          <button key="wallet" className="btn-ghost mono text-xs" onClick={disconnect} title="Desconectar" data-testid="wallet">
            {short(account)}
          </button>
        ) : (
          <button key="connect" className="btn-primary" onClick={connect} disabled={connecting} data-testid="connect">
            {connecting ? "Conectando…" : "Conectar MetaMask"}
          </button>
        )}
      </div>
      {wrongNetwork && (
        <div className="bg-danger/15 px-4 py-2 text-center text-sm text-danger">
          Estás en otra red. <button className="underline" onClick={() => void switchNetwork()}>Cambiar a la red de Micelio</button>
        </div>
      )}
      {error && <div className="bg-danger/10 px-4 py-1 text-center text-xs text-danger">{error}</div>}
    </header>
  );
}
