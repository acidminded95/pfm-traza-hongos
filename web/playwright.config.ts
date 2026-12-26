import { defineConfig } from "@playwright/test";

/**
 * Pruebas de extremo a extremo contra la dApp, el backend y un Anvil reales:
 *   scripts/dev.sh            (cadena limpia con la semilla)
 *   npm run e2e
 * La cartera es simulada (e2e/wallet.ts): MetaMask real no se puede automatizar aquí.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3007",
    channel: process.env.PW_CHANNEL,
    viewport: { width: 1440, height: 1000 },
  },
});
