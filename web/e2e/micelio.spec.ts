import { expect, test, type Page } from "@playwright/test";
import { installPhantom, installWallet } from "./wallet";

/** El recorrido completo del enunciado sobre una misma cadena y en orden: alta, insumo, granja,
 *  distribuidor, cliente, alerta sanitaria y errores de cartera. */

const RPC_URL = process.env.E2E_RPC_URL ?? "http://127.0.0.1:8551";
const ADMIN = 0, FACTORY = 2, RETAILER = 3, CONSUMER = 4, AUTHORITY = 5, NEW = 8;
const NEW_ADDR = "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f";
const FACTORY_ADDR = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const RETAILER_ADDR = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const CONSUMER_ADDR = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65";

test.describe.configure({ mode: "serial" });
let page: Page;
let input = 0;
let derived = 0;
const errors: string[] = [];

/** Cambia de cuenta y espera a que la cabecera enseñe la nueva dirección. */
async function as(index: number, short: string) {
  await page.evaluate((i) => window.__wallet.switchAccount(i), index);
  await expect(page.getByTestId("wallet")).toContainText(short);
}
async function idOf(name: string) {
  const card = page.locator('[data-testid^="token-"]', { hasText: name }).first();
  await expect(card).toBeVisible();
  return Number((await card.getAttribute("data-testid"))!.slice(6));
}
async function send(id: number, to: string, amount: string) {
  await page.goto(`/tokens/${id}/transfer`);
  await expect(page.getByTestId("balance")).not.toHaveText("0");
  await page.getByLabel("Dirección del destinatario").fill(to);
  await page.getByLabel("Cantidad", { exact: true }).fill(amount);
  await page.getByTestId("transfer-submit").click();
  await page.waitForURL("**/transfers");
}
async function answer(name: string, action: "Aceptar" | "Rechazar") {
  await page.goto("/transfers");
  const row = page.getByTestId("incoming").locator("li", { hasText: name }).first();
  await row.getByRole("button", { name: action }).click();
  await expect(row).toContainText(action === "Aceptar" ? "Aceptada" : "Rechazada");
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => void d.accept("motivo de prueba"));
  await page.addInitScript(installWallet, RPC_URL);
});
test.afterAll(async () => {
  await page?.close();
  expect(errors, "errores sin manejar en la página").toEqual([]);
});

test("1 · sin cartera se traza un producto hasta sus insumos", async () => {
  await page.goto("/");
  await page.getByLabel("Id de lote").fill("15");
  await page.getByRole("button", { name: "Trazar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cápsulas de Reishi");
  await expect(page.getByTestId("genealogy")).toContainText("Jeringas de esporas de Reishi");
  await expect(page.getByTestId("genealogy")).toContainText("Sustrato de encino");
  await expect(page.getByTestId("timeline")).toContainText("Fructificación");
  await expect(page.getByTestId("qr")).toBeVisible();
});

test("2 · las lecturas coinciden con la raíz de Merkle", async () => {
  const stage = page.getByTestId("timeline").locator("li", { hasText: "Fructificación" }).first();
  await stage.getByRole("button", { name: /Raíz Merkle/ }).click();
  await expect(stage).toContainText("coinciden con la raíz");
  await expect(stage).toContainText("1 fuera de rango");
  await stage.getByRole("button", { name: "Probar una lectura al azar" }).click();
  await expect(stage).toContainText("verificada con");
});

test("3 · una cuenta nueva pide rol, el admin aprueba y se registra como actor", async () => {
  await page.goto("/");
  await page.evaluate((i) => window.__wallet.switchAccount(i), NEW);
  await page.getByTestId("connect").click();
  await expect(page.getByText("Solicita tu rol")).toBeVisible();
  await page.getByTestId("request-role").click();
  await expect(page.getByTestId("pending")).toBeVisible();

  await as(ADMIN, "0xf39F");
  await page.goto("/admin/users");
  const row = page.getByTestId(`user-${NEW_ADDR}`);
  await row.getByTestId("approve").click();
  await expect(row).toContainText("Aprobado");

  await as(NEW, "0x2361");
  await page.goto("/profile");
  await page.getByLabel("Nombre").fill("Hongos de la Niebla");
  await page.getByLabel("Ubicación").fill("Xalapa, Veracruz");
  await page.getByTestId("register-actor").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hongos de la Niebla");
});

test("4 · el proveedor crea un insumo y lo envía a la granja", async () => {
  await page.goto("/tokens/create");
  await page.getByLabel("Nombre").fill("Esporas de Enoki");
  await page.getByLabel("Cantidad", { exact: true }).fill("100");
  await page.getByTestId("create-submit").click();
  await page.waitForURL("**/tokens");
  input = await idOf("Esporas de Enoki");
  await send(input, FACTORY_ADDR, "60");
  await expect(page.getByTestId("outgoing")).toContainText("Esporas de Enoki");
});

test("5 · la granja acepta y crea un lote derivado que consume el insumo", async () => {
  await as(FACTORY, "0x3C44");
  await answer("Esporas de Enoki", "Aceptar");
  await page.goto("/tokens/create");
  await page.getByLabel("Nombre").fill("Enoki en charola");
  await page.getByLabel("Cantidad", { exact: true }).fill("30");
  await page.getByLabel(`Cantidad del lote ${input}`).fill("25");
  await page.getByTestId("create-submit").click();
  await page.waitForURL("**/tokens");
  derived = await idOf("Enoki en charola");
  await page.goto(`/tokens/${derived}`);
  await expect(page.getByTestId("genealogy")).toContainText("Esporas de Enoki");
  await page.goto(`/tokens/${input}/transfer`);
  await expect(page.getByTestId("balance")).toHaveText("35"); // 60 - 25: balance de masas
});

test("6 · la granja registra una etapa con sensores sellados", async () => {
  await page.goto(`/tokens/${derived}`);
  const form = page.getByTestId("evidence-form");
  await form.getByRole("button", { name: /Leer sensores/ }).click();
  await expect(form).toContainText("humedad");
  await form.getByTestId("record-event").click();
  await expect(page.getByTestId("timeline")).toContainText("Fructificación");
  await expect(page.getByTestId("timeline")).toContainText("Raíz Merkle");
});

test("7 · distribuidor y cliente: aceptar y rechazar devuelve el saldo", async () => {
  await send(derived, RETAILER_ADDR, "20");
  await as(RETAILER, "0x90F7");
  await answer("Enoki en charola", "Aceptar");
  await send(derived, CONSUMER_ADDR, "5");
  await as(CONSUMER, "0x15d3");
  await answer("Enoki en charola", "Rechazar");
  await as(RETAILER, "0x90F7");
  await page.goto(`/tokens/${derived}/transfer`);
  await expect(page.getByTestId("balance")).toHaveText("20");
});

test("8 · la autoridad retira el insumo y el derivado queda bloqueado", async () => {
  await as(AUTHORITY, "0x9965");
  await page.goto(`/tokens/${input}`);
  await page.getByLabel("Motivo de la alerta").fill("Contaminación en laboratorio");
  await page.getByTestId("recall").click();
  await expect(page.getByTestId("recall-banner")).toContainText("Contaminación en laboratorio");
  await page.goto(`/tokens/${derived}`);
  await expect(page.getByTestId("recall-banner")).toContainText(`lote #${input}`);
  await as(RETAILER, "0x90F7");
  await page.goto(`/tokens/${derived}/transfer`);
  await expect(page.getByText("El lote tiene una alerta sanitaria.")).toBeVisible();
  await expect(page.getByTestId("transfer-submit")).toBeDisabled();
});

test("9 · cancelar la firma y estar en otra red se explican", async () => {
  await as(NEW, "0x2361");
  await page.goto("/tokens/create");
  await page.getByLabel("Nombre").fill("No se crea");
  await page.getByLabel("Cantidad", { exact: true }).fill("1");
  await page.evaluate(() => window.__wallet.rejectNext());
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("tx-status")).toContainText("cancelado la firma");
  await page.evaluate(() => window.__wallet.setChain("0x1"));
  await expect(page.getByText("Estás en otra red.")).toBeVisible();
  await page.evaluate(() => window.__wallet.failSwitch(-32002));
  await page.getByRole("button", { name: "Cambiar a la red de Micelio" }).click();
  await expect(page.getByText("ya tiene una solicitud abierta")).toBeVisible();
  await page.getByRole("button", { name: "Cambiar a la red de Micelio" }).click();
  await expect(page.getByText("Estás en otra red.")).toHaveCount(0);
});

test("10 · la sesión sobrevive a recargar y desconectar la cierra", async () => {
  await page.reload();
  await expect(page.getByTestId("wallet")).toContainText("0x2361");
  await page.getByTestId("wallet").click();
  await expect(page.getByTestId("connect")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("connect")).toBeVisible();
});

test("11 · el asistente responde sobre las alertas", async () => {
  await page.getByTestId("chat-toggle").click();
  await page.getByRole("button", { name: "¿Hay alertas sanitarias?" }).click();
  await expect(page.getByTestId("chat")).toContainText(/#5/);
});

test("12 · los permisos se respetan: rol equivocado y administración", async () => {
  await page.getByTestId("chat-toggle").click();
  await page.getByTestId("connect").click();
  await as(FACTORY, "0x3C44");
  await page.goto("/admin/users");
  await expect(page.getByText("Solo el administrador puede ver esta página.")).toBeVisible();
  await page.goto("/tokens/18/transfer");
  await expect(page.getByTestId("balance")).not.toHaveText("0");
  await page.getByLabel("Dirección del destinatario").fill(CONSUMER_ADDR); // la granja solo envía al distribuidor
  await page.getByLabel("Cantidad", { exact: true }).fill("1");
  await page.getByTestId("transfer-submit").click();
  await expect(page.getByTestId("tx-status")).toContainText("no permite enviar a ese rol");
});

test("13 · en el celular ninguna página se sale por los lados", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/dashboard", "/tokens", "/tokens/create", "/tokens/15", "/transfers", "/profile", "/trace/15"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(400);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect.soft(extra, path).toBeLessThanOrEqual(0);
  }
});

test("14 · el rebote se mantiene mientras se empuja y se suelta al parar", async ({ browser }) => {
  const p = await browser.newPage();
  await p.goto("/trace/15");
  await expect(p.getByTestId("genealogy")).toBeVisible();
  await p.mouse.move(300, 400);
  const shift = () => p.locator("main").evaluate((m) => new DOMMatrix(getComputedStyle(m).transform).m42);
  // los eventos salen desde la página para que el ritmo sea exacto: panel táctil cada 16 ms y ratón cada 300 ms
  const push = (delta: number, every: number, times: number) => p.evaluate(async ([dy, ms, n]) => {
    const main = document.querySelector("main")!;
    const seen: number[] = [];
    for (let i = 0; i < n; i++) {
      main.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, bubbles: true }));
      await new Promise((r) => setTimeout(r, ms));
      seen.push(new DOMMatrix(getComputedStyle(main).transform).m42);
    }
    return Math.min(...seen.slice(Math.floor(n / 3)));
  }, [delta, every, times]);
  expect(await push(-12, 16, 90)).toBeGreaterThan(40);
  await expect.poll(shift, { timeout: 2500 }).toBe(0);
  expect(await push(-100, 300, 6)).toBeGreaterThan(40);
  await expect.poll(shift, { timeout: 2500 }).toBe(0);
  await p.mouse.wheel(0, 300); // en mitad de la página el scroll es el normal
  await p.waitForTimeout(300);
  expect(await shift()).toBe(0);
  await p.close();
});

test("15 · el selector de tema se abre con el cursor, el teclado o el dedo", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true });
  const p = await context.newPage();
  await p.goto("/trace");
  const theme = () => p.evaluate(() => document.documentElement.dataset.theme ?? "system");
  await p.getByTestId("theme").hover();
  await p.getByRole("menuitemradio", { name: "Tema oscuro" }).click();
  expect(await theme()).toBe("dark");
  await p.mouse.move(5, 500);
  await expect(p.getByRole("menu")).toBeHidden();
  await p.getByTestId("theme").focus();
  await p.keyboard.press("Enter");
  await expect(p.getByRole("menuitemradio", { name: "Tema oscuro" })).toBeFocused();
  await p.keyboard.press("ArrowUp");
  await p.keyboard.press("Enter");
  expect(await theme()).toBe("light");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Escape");
  await expect(p.getByRole("menu")).toBeHidden();
  await p.getByTestId("theme").tap();
  await p.getByRole("menuitemradio", { name: "Tema del sistema" }).tap();
  expect(await theme()).toBe("system");
  await expect(p.getByRole("menu")).toBeHidden();
  await context.close();
});

test("16 · con Phantom instalada se usa MetaMask para conectar, firmar y seguir los cambios", async ({ browser }) => {
  const context = await browser.newContext();
  const p = await context.newPage();
  const failures: string[] = [];
  p.on("pageerror", (e) => failures.push(e.message));
  await p.addInitScript(installWallet, RPC_URL);
  await p.addInitScript(installPhantom); // la última en cargar se queda con window.ethereum
  await p.goto("/");
  await p.evaluate((i) => window.__wallet.switchAccount(i), NEW);
  await p.getByTestId("connect").click();
  await expect(p.getByTestId("wallet")).toContainText("0x2361");
  await p.goto("/tokens/create");
  await expect(p.getByTestId("wallet")).toContainText("0x2361"); // la sesión también vuelve por MetaMask
  await p.getByLabel("Nombre").fill("Esporas de Cordyceps");
  await p.getByLabel("Cantidad", { exact: true }).fill("10");
  await p.getByTestId("create-submit").click();
  await p.waitForURL("**/tokens");
  expect(await p.evaluate(() => window.__wallet.sentCount())).toBe(1);
  await p.evaluate((i) => window.__wallet.switchAccount(i), FACTORY);
  await expect(p.getByTestId("wallet")).toContainText("0x3C44");
  await p.evaluate(() => window.__wallet.setChain("0x1"));
  await p.getByRole("button", { name: "Cambiar a la red de Micelio" }).click();
  await expect(p.getByText("Estás en otra red")).toBeHidden();
  expect(await p.evaluate(() => (window as unknown as { __phantom: string[] }).__phantom)).toEqual([]);
  expect(failures).toEqual([]);
  await context.close();
});

test("17 · sin MetaMask, o si no responde, el botón de conectar vuelve con una explicación", async ({ browser }) => {
  const context = await browser.newContext();
  const only = await context.newPage();
  await only.addInitScript(installPhantom);
  await only.goto("/");
  await only.getByTestId("connect").click();
  await expect(only.getByText("No se encontró MetaMask")).toBeVisible();
  await expect(only.getByTestId("connect")).toBeEnabled();

  const silent = await context.newPage();
  await silent.clock.install();
  await silent.addInitScript(installWallet, RPC_URL);
  await silent.goto("/");
  await silent.evaluate(() => window.__wallet.holdConnect());
  await silent.getByTestId("connect").click();
  await expect(silent.getByTestId("connect")).toBeDisabled();
  await silent.clock.fastForward(21_000);
  await expect(silent.getByText("MetaMask espera tu respuesta")).toBeVisible();
  await expect(silent.getByTestId("connect")).toBeEnabled();
  await context.close();
});
