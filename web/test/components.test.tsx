import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Lot, Transfer } from "@/lib/api";

const h = vi.hoisted(() => ({
  wallet: {} as Record<string, unknown>,
  push: vi.fn(),
  chat: vi.fn(),
  accept: vi.fn(),
  transfer: vi.fn(),
}));
vi.mock("@/contexts/Web3Context", () => ({ useWeb3: () => h.wallet }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }), usePathname: () => "/tokens" }));
vi.mock("@/lib/api", async (original) => {
  const real = await original<typeof import("@/lib/api")>();
  return { ...real, api: { ...real.api, chat: h.chat, sync: vi.fn().mockResolvedValue({}) } };
});
vi.mock("@/lib/web3", async (original) => {
  const real = await original<typeof import("@/lib/web3")>();
  return { ...real, web3: { acceptTransfer: h.accept, transfer: h.transfer } };
});

import { ChatWidget } from "@/components/ChatWidget";
import { Genealogy } from "@/components/Genealogy";
import { Guard } from "@/components/Guard";
import { Header } from "@/components/Header";
import { Sparkline } from "@/components/Sparkline";
import { TokenCard } from "@/components/TokenCard";
import { TraceSearch } from "@/components/TraceSearch";
import { TransferList } from "@/components/TransferList";

const ME = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const OTHER = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const base = { account: null, role: null, approved: false, isAdmin: false, connecting: false, wrongNetwork: false, error: null, connect: vi.fn(), disconnect: vi.fn(), switchNetwork: vi.fn() };
const tx = { hash: "0xabcdef0123456789", wait: vi.fn().mockResolvedValue({}) };

beforeEach(() => {
  h.wallet = { ...base };
  Element.prototype.scrollIntoView = vi.fn();
  for (const f of [h.push, h.chat, h.accept, h.transfer]) f.mockReset();
});
afterEach(cleanup);

describe("Header", () => {
  const links = () => screen.getAllByRole("link").map((l) => l.textContent?.trim());
  it("sin cartera solo ofrece trazar", () => {
    render(<Header />);
    expect(links()).toEqual(["Micelio", "Trazar"]);
  });
  it("un rol aprobado ve sus páginas, pero no la de administración", () => {
    h.wallet = { ...base, account: ME, role: "Retailer", approved: true };
    render(<Header />);
    expect(links()).toEqual(["Micelio", "Panel", "Lotes", "Transferencias", "Trazar", "Perfil"]);
  });
  it("avisa de la red equivocada", () => {
    h.wallet = { ...base, account: ME, wrongNetwork: true };
    render(<Header />);
    fireEvent.click(screen.getByText("Cambiar a la red de Micelio"));
    expect(base.switchNetwork).toHaveBeenCalled();
  });
});

describe("Guard", () => {
  it("pide cartera, luego aprobación, y después deja pasar", () => {
    const { rerender } = render(<Guard>dentro</Guard>);
    expect(screen.queryByText("dentro")).toBeNull();
    h.wallet = { ...base, account: ME };
    rerender(<Guard>dentro</Guard>);
    expect(screen.getByText(/aún no está aprobado/)).toBeTruthy();
    h.wallet = { ...base, account: ME, approved: true };
    rerender(<Guard>dentro</Guard>);
    expect(screen.getByText("dentro")).toBeTruthy();
    rerender(<Guard admin>dentro</Guard>);
    expect(screen.queryByText("dentro")).toBeNull();
  });
});

describe("TransferList", () => {
  const t: Transfer = { id: 7, from: OTHER, to: ME, tokenId: 15, dateCreated: 1_798_000_000, amount: 20, status: 0, tokenName: "Cápsulas" };
  it("solo el destinatario de una pendiente puede responder", () => {
    const { rerender } = render(<TransferList items={[t]} me={ME.toLowerCase()} />);
    expect(screen.getByTestId("accept-7")).toBeTruthy();
    rerender(<TransferList items={[t]} me={OTHER} />);
    expect(screen.queryByTestId("accept-7")).toBeNull();
    rerender(<TransferList items={[{ ...t, status: 1 }]} me={ME} />);
    expect(screen.queryByTestId("accept-7")).toBeNull();
  });
  it("acepta, espera al bloque y avisa", async () => {
    h.accept.mockResolvedValue(tx);
    const done = vi.fn();
    render(<TransferList items={[t]} me={ME} onDone={done} />);
    fireEvent.click(screen.getByTestId("accept-7"));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(h.accept).toHaveBeenCalledWith(7n);
  });
  it("si se cancela la firma lo explica y no avisa", async () => {
    h.accept.mockRejectedValue({ code: 4001 });
    const done = vi.fn();
    render(<TransferList items={[t]} me={ME} onDone={done} />);
    fireEvent.click(screen.getByTestId("accept-7"));
    expect(await screen.findByText(/cancelado la firma/)).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
  });
});

describe("TokenCard", () => {
  const lot = { id: 10, name: "Bolsas de Shiitake", totalSupply: 80, features: '{"unit":"bolsas"}', featuresJson: { unit: "bolsas" }, parentId: 3, recallSource: 5 } as unknown as Lot;
  it("distingue la alerta heredada de la propia", () => {
    const { rerender } = render(<TokenCard lot={lot} balance="12" />);
    expect(screen.getByText(/heredada del lote #5/)).toBeTruthy();
    rerender(<TokenCard lot={{ ...lot, recallSource: 10 }} />);
    expect(screen.getByText(/en este lote/)).toBeTruthy();
    rerender(<TokenCard lot={{ ...lot, recallSource: 0 }} />);
    expect(screen.queryByText(/Alerta sanitaria/)).toBeNull();
  });
});

describe("Genealogy", () => {
  it("enseña todos los antepasados y sus cantidades", () => {
    const up = { id: 15, parents: [{ id: 13, name: "Seco", amount: 4500, featuresJson: { unit: "g" }, parents: [{ id: 1, name: "Esporas", amount: 6 }] }] };
    render(<Genealogy up={up} down={{ id: 15 }} base="/trace" />);
    expect(screen.getByText("Esporas").closest("a")?.getAttribute("href")).toBe("/trace/1");
    expect(screen.getByText("4,500 g")).toBeTruthy();
    expect(screen.getByText("Aún no se ha transformado.")).toBeTruthy();
  });
});

describe("Sparkline", () => {
  it("marca solo los puntos fuera de rango", () => {
    const { container } = render(<Sparkline values={[85, 90, 71, 97]} min={80} max={95} label="humedad" />);
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });
});

describe("TraceSearch", () => {
  it("acepta el id con almohadilla y descarta lo que no es un número", () => {
    render(<TraceSearch />);
    const input = screen.getByLabelText("Id de lote");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.click(screen.getByText("Trazar"));
    expect(h.push).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "#15" } });
    fireEvent.click(screen.getByText("Trazar"));
    expect(h.push).toHaveBeenCalledWith("/trace/15");
  });
});

describe("ChatWidget", () => {
  const ask = async (actions: unknown[]) => {
    h.wallet = { ...base, account: ME, approved: true };
    h.chat.mockResolvedValue({ reply: "Listo", actions, tools: [], model: "prueba" });
    render(<ChatWidget />);
    fireEvent.click(screen.getByTestId("chat-toggle"));
    fireEvent.click(screen.getByText("Resume la red"));
    await screen.findByText("Listo");
  };
  it("enseña la llamada real antes de firmar y no firma sola", async () => {
    h.transfer.mockResolvedValue(tx);
    await ask([{ contract: "SupplyChain", method: "transfer", args: [OTHER, 15, 3], summary: "Enviar 3" }]);
    expect(screen.getByText(`transfer(${OTHER}, lote 15, 3)`)).toBeTruthy();
    expect(h.transfer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Firmar en MetaMask"));
    await waitFor(() => expect(h.transfer).toHaveBeenCalledWith(OTHER, 15n, 3n));
  });
  it("ignora métodos no permitidos y argumentos no válidos", async () => {
    await ask([
      { contract: "SupplyChain", method: "changeStatusUser", args: [ME, 1], summary: "Aprobar" },
      { contract: "SupplyChain", method: "transfer", args: ["no-es-dirección", 15, 3], summary: "Enviar" },
    ]);
    expect(screen.queryByText("Firmar en MetaMask")).toBeNull();
  });
});
