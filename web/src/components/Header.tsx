"use client";
// Header (README): navegación según el rol, tema, estado de la cartera y aviso de red equivocada.
// En el celular la misma navegación baja al borde inferior, al alcance del pulgar.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABEL, type Role } from "@/contracts/config";
import { useWallet } from "@/hooks/useWallet";
import { short } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ThemeSwitch } from "./ThemeSwitch";
import { ThreadText } from "./ThreadText";

const ICON: Record<string, string> = {
  "/dashboard": "M4 20V13M13 20V6M22 20V10",
  "/tokens": "M8 7H22M8 13H22M8 19H22M3.5 7v.1M3.5 13v.1M3.5 19v.1",
  "/transfers": "M4 9H21L16 4M22 17H5L10 22",
  "/trace": "M18 11A7 7 0 1 1 4 11A7 7 0 1 1 18 11M16.5 16.5L22 22",
  "/admin": "M13 3L22 7C22 15 19 20 13 23C7 20 4 15 4 7zM9 13L12 16L17 10",
  "/profile": "M17.5 8.5A4.5 4.5 0 1 1 8.5 8.5A4.5 4.5 0 1 1 17.5 8.5M4 23C5 14 21 14 22 23",
};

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
    <header className="sticky top-0 z-[1100] border-b-2 border-line bg-bg">
      <div className="mx-auto flex min-h-[58px] max-w-[1400px] flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-1.5 sm:min-h-[70px] sm:px-5">
        <Link href="/" className="mr-auto flex min-h-11 flex-none items-center gap-2 font-display text-[1.2rem] font-bold leading-none sm:text-2xl">
          <svg viewBox="0 0 80 80" className="art w-6 sm:w-8" aria-hidden="true">
            <path className="a" d="M8 42C8 16 72 16 72 42Q40 52 8 42z" />
            <path className="sa" strokeWidth="8" d="M40 48V70M40 58Q28 60 22 72M40 58Q52 60 58 72" />
          </svg>
          <span><ThreadText>Micelio</ThreadText></span>
        </Link>
        <nav aria-label="Principal" className="flex max-[719px]:fixed max-[719px]:inset-x-0 max-[719px]:bottom-0 max-[719px]:z-30 max-[719px]:justify-around max-[719px]:border-t-2 max-[719px]:border-line max-[719px]:bg-bg max-[719px]:px-1.5 max-[719px]:py-1 min-[720px]:max-[799px]:order-5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined}
              className="flex min-h-11 items-center rounded-full px-3 font-semibold transition hover:bg-raised aria-[current]:bg-line max-[719px]:min-h-[58px] max-[719px]:flex-col max-[719px]:justify-center max-[719px]:gap-0.5 max-[719px]:rounded-[18px] max-[719px]:px-1.5 max-[719px]:text-[.8rem] max-[719px]:leading-tight">
              <svg viewBox="0 0 26 26" className="hidden h-[26px] w-[26px] max-[719px]:block" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[l.href]} /></svg>
              {l.label}
            </Link>
          ))}
        </nav>
        <ThemeSwitch />
        {account ? (
          <button key="wallet" type="button" onClick={disconnect} title="Desconectar" data-testid="wallet"
            className="flex min-h-11 flex-none flex-col items-center justify-center rounded-[18px] bg-raised px-3.5 py-1 leading-tight transition hover:bg-line">
            <span className="mono text-[.95rem]">{short(account)}</span>
            {(isAdmin || role) && (
              <span className="text-[.8rem] font-semibold text-ok" data-testid="role-badge">
                {isAdmin ? "Administrador" : `${ROLE_LABEL[role as Role] ?? role}${approved ? "" : " (pendiente)"}`}
              </span>
            )}
          </button>
        ) : (
          <Button key="connect" className="min-h-11! px-3! sm:px-5!" onClick={connect} disabled={connecting} data-testid="connect">
            {connecting ? "Conectando…" : <>Conectar <span className="hidden sm:inline">MetaMask</span></>}
          </Button>
        )}
      </div>
      {wrongNetwork && (
        <div className="bg-danger-bg px-4 py-1 text-center font-semibold text-danger">
          Estás en otra red. <button className="min-h-11 underline" onClick={() => void switchNetwork()}>Cambiar a la red de Micelio</button>
        </div>
      )}
      {error && <div className="bg-danger-bg px-4 py-2 text-center text-danger">{error}</div>}
    </header>
  );
}
