import { describe, expect, it } from "vitest";
import { Interface } from "ethers";
import { ABIS } from "@/contracts/config";
import { features, meta, short } from "@/lib/api";
import { humanError, Web3Service } from "@/lib/web3";

describe("humanError", () => {
  it("explica la firma cancelada", () => {
    expect(humanError({ code: "ACTION_REJECTED" })).toMatch(/cancelado la firma/);
    expect(humanError({ code: 4001 })).toMatch(/cancelado la firma/);
  });
  it("traduce los errores personalizados del contrato", () => {
    expect(humanError({ revert: { name: "InsufficientBalance" } })).toBe("Saldo insuficiente.");
    expect(humanError({ revert: { name: "TokenRecalled" } })).toMatch(/alerta sanitaria/);
  });
  it("descodifica el revert aunque la cartera lo anide", () => {
    const data = new Interface(ABIS.SupplyChain).getError("InvalidRoleTransfer")!.selector;
    expect(humanError({ code: "CALL_EXCEPTION", info: { error: { data: { data } } } })).toMatch(/no permite enviar a ese rol/);
  });
  it("si no lo conoce, enseña el mensaje original", () => {
    expect(humanError({ revert: { name: "Otro" }, shortMessage: "execution reverted" })).toBe("execution reverted");
    expect(humanError(new Error("algo"))).toContain("algo");
  });
});

describe("features y metadata", () => {
  it("lee el JSON de las features", () => {
    expect(features({ features: '{"unit":"kg"}', featuresJson: "" })).toEqual({ unit: "kg" });
  });
  it("no se rompe si no es JSON", () => {
    expect(features({ features: "texto libre", featuresJson: "texto libre" })).toEqual({});
    expect(meta({ metadata: "nota suelta" })).toEqual({ notes: "nota suelta" });
  });
  it("acorta direcciones", () => {
    expect(short("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC")).toBe("0x3C44…93BC");
    expect(short(undefined)).toBe("");
  });
});

describe("Web3Service", () => {
  it("no deja escribir sin cartera", () => {
    expect(() => new Web3Service().acceptTransfer(1n)).toThrow(/Conecta tu cartera/);
  });
});
