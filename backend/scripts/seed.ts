// Semilla de la demo: una cadena completa de hongos sobre Anvil, de los insumos al restaurante.
// Usa las claves públicas de prueba de Anvil (solo valen en local). Deja las cuentas 8 y 9 sin
// registrar para enseñar el alta en el vídeo. Anvil arranca ~45 días en el pasado y la semilla
// avanza el reloj etapa a etapa, así la línea de tiempo y los sensores tienen fechas creíbles.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NonceManager, type ContractTransactionResponse } from "ethers";
import { anvilWallet, contracts, provider } from "../src/chain.ts";
import { Db } from "../src/db.ts";
import { FileStore } from "../src/files.ts";
import { simulate, type Stage } from "../src/sensors.ts";
import { buildApi } from "../src/server.ts";

const DATA = process.env.DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "../data");
const p = provider();
const db = new Db(DATA);
const files = new FileStore(DATA);
const api = buildApi(db, files);

const ADMIN = 0, ESPORAS = 1, GRANJA = 2, DISTRIB = 3, RESTAURANTE = 4, LAB = 5, AUDITOR = 6, SUSTRATOS = 7;
// un gestor de nonce por cuenta: las transacciones van seguidas y sin carreras
const signers = new Map<number, NonceManager>();
const w = (i: number) => signers.get(i) ?? signers.set(i, new NonceManager(anvilWallet(i, p))).get(i)!;
const c = (i: number) => contracts(w(i));
const addr = (i: number) => anvilWallet(i, p).address;
const DAY = 86_400;

async function send(x: Promise<ContractTransactionResponse>) {
  const r = await (await x).wait();
  if (!r || r.status !== 1) throw new Error("transacción fallida");
  return r;
}
async function advance(seconds: number) {
  await p.send("evm_increaseTime", [seconds]);
  await p.send("evm_mine", []);
}
async function now() {
  return (await p.getBlock("latest"))!.timestamp;
}

// ------------------------------------------------------------------ fotos de ejemplo (SVG)

const PALETTE: Record<string, [string, string]> = {
  reishi: ["#7a2e1d", "#c8642f"],
  melena: ["#efe6d2", "#c9b994"],
  shiitake: ["#5b3a24", "#a0764f"],
  insumo: ["#3c4a3a", "#8fa37f"],
};
async function photo(title: string, subtitle: string, kind: keyof typeof PALETTE, n = 3) {
  const [a, b] = PALETTE[kind];
  const caps = Array.from({ length: n }, (_, i) => {
    const x = 90 + i * (420 / n) + 40, s = 0.8 + ((i * 37) % 5) / 10;
    return kind === "melena"
      ? `<g transform="translate(${x} 230) scale(${s})"><ellipse rx="52" ry="44" fill="${a}"/>${Array.from({ length: 9 }, (_, k) => `<path d="M${-44 + k * 11} 10 q2 26 0 40" stroke="${b}" stroke-width="5" fill="none"/>`).join("")}</g>`
      : `<g transform="translate(${x} 240) scale(${s})"><rect x="-10" y="-6" width="20" height="60" rx="8" fill="#e9dcc3"/><path d="M-62 0 Q0 -80 62 0 Z" fill="${a}"/><path d="M-62 0 Q0 -40 62 0" fill="none" stroke="${b}" stroke-width="6"/></g>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a1d"/><stop offset="1" stop-color="#0f150e"/></linearGradient></defs>
<rect width="640" height="420" fill="url(#g)"/>
<path d="M0 330 Q160 300 320 330 T640 330 V420 H0 Z" fill="#3b2f22"/>
${caps}
<text x="28" y="52" font-family="Georgia, serif" font-size="28" fill="#f3ead8">${title}</text>
<text x="28" y="84" font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#b9c4a8">${subtitle}</text>
<text x="28" y="396" font-family="monospace" font-size="12" fill="#8a9479">imagen de ejemplo · Micelio</text>
</svg>`;
  return (await files.put(new TextEncoder().encode(svg), `${title}.svg`, "image/svg+xml")).cid;
}

// ------------------------------------------------------------------ ayudantes de dominio

const GEO = {
  esporas: { place: "Laboratorio Esporas del Cofre, Perote, Veracruz", lat: 19.562, lng: -97.247 },
  sustratos: { place: "Sustratos La Malinche, Huamantla, Tlaxcala", lat: 19.313, lng: -97.923 },
  granja: { place: "Granja Micelio, Cuajimoloyas, Oaxaca", lat: 17.117, lng: -96.449 },
  distrib: { place: "Almacén Bosque Vivo, Iztapalapa, CDMX", lat: 19.374, lng: -99.09 },
  restaurante: { place: "Restaurante La Seta Azul, Roma Norte, CDMX", lat: 19.418, lng: -99.162 },
  lab: { place: "Laboratorio de Salud Pública, Puebla", lat: 19.043, lng: -98.198 },
};
type Place = (typeof GEO)[keyof typeof GEO];

async function nextToken() {
  return Number(await c(ADMIN).sc.nextTokenId());
}
async function nextTransfer() {
  return Number(await c(ADMIN).sc.nextTransferId());
}

async function create(who: number, name: string, supply: number, features: object) {
  const id = await nextToken();
  await send(c(who).sc.createToken(name, supply, JSON.stringify(features), 0));
  return id;
}
async function derive(who: number, name: string, supply: number, features: object, parents: [number, number][]) {
  const id = await nextToken();
  await send(c(who).sc.createDerivedToken(name, supply, JSON.stringify(features), parents.map((x) => x[0]), parents.map((x) => x[1])));
  return id;
}
async function move(from: number, to: number, token: number, amount: number, outcome: "accept" | "reject" | "pending" = "accept") {
  const id = await nextTransfer();
  await send(c(from).sc.transfer(addr(to), token, amount));
  if (outcome === "accept") await send(c(to).sc.acceptTransfer(id));
  if (outcome === "reject") await send(c(to).sc.rejectTransfer(id));
  return id;
}
async function event(who: number, batch: number, type: string, at: Place, meta: object) {
  await send(c(who).ft.recordEvent(batch, type, at.place, JSON.stringify({ geo: { lat: at.lat, lng: at.lng }, ...meta })));
}
/** Simula los sensores de una etapa, sella la raíz de Merkle y la registra como evento. */
async function stage(who: number, batch: number, st: Stage, at: Place, opts: { hours?: number; anomaly?: boolean; photos?: string[]; notes?: string } = {}) {
  const readings = simulate(batch, st, await now(), opts.hours ?? 12, 30, opts.anomaly ?? false);
  db.addReadings(readings);
  const sealed = api.sealStage(batch, st);
  await event(who, batch, `etapa:${st}`, at, {
    stage: st,
    merkleRoot: sealed.root,
    readings: sealed.count,
    summary: sealed.summary,
    photos: opts.photos ?? [],
    notes: opts.notes ?? "",
  });
}

// ------------------------------------------------------------------ la historia

async function main() {
  const t0 = Date.now();

  // 1. Altas: cada cuenta pide su rol, el admin aprueba y se registra como actor (TFM 1)
  const altas: [number, string, number, string, Place | null][] = [
    [ESPORAS, "Producer", 1, "Esporas del Cofre", GEO.esporas],
    [SUSTRATOS, "Producer", 1, "Sustratos La Malinche", GEO.sustratos],
    [GRANJA, "Factory", 2, "Granja Micelio", GEO.granja],
    [DISTRIB, "Retailer", 3, "Distribuciones Bosque Vivo", GEO.distrib],
    [RESTAURANTE, "Consumer", 0, "La Seta Azul", GEO.restaurante],
    [LAB, "Authority", 5, "Laboratorio de Salud Pública", GEO.lab],
    [AUDITOR, "Auditor", 0, "Auditoría Trazabilidad", null],
  ];
  for (const [i, role] of altas) await send(c(i).sc.requestUserRole(role));
  for (const [i] of altas) await send(c(ADMIN).sc.changeStatusUser(addr(i), 1));
  for (const [i, , actorRole, name, at] of altas) if (actorRole) await send(c(i).ft.registerActor(name, actorRole, at!.place));
  // una solicitud que el admin rechaza (cuenta 9) y otra pendiente (cuenta 8 queda libre)
  await send(c(9).sc.requestUserRole("Retailer"));
  await send(c(ADMIN).sc.changeStatusUser(addr(9), 2));

  // 2. Insumos: esporas, sustratos, bolsas y material de laboratorio
  const fotoEsporas = await photo("Jeringas de esporas", "Cepas certificadas, lote de laboratorio", "insumo", 2);
  const reishiSp = await create(ESPORAS, "Jeringas de esporas de Reishi", 50, { species: "Ganoderma lucidum", kind: "insumo", unit: "jeringas", strain: "GL-07", volume: "10 ml", photo: fotoEsporas });
  const melenaSp = await create(ESPORAS, "Jeringas de esporas de Melena de león", 50, { species: "Hericium erinaceus", kind: "insumo", unit: "jeringas", strain: "HE-12", volume: "10 ml", photo: fotoEsporas });
  const shiitakeSp = await create(ESPORAS, "Jeringas de esporas de Shiitake", 40, { species: "Lentinula edodes", kind: "insumo", unit: "jeringas", strain: "LE-03", volume: "10 ml" });
  // el sustrato de encino entra por la ruta del TFM 1 (createBatch)
  const encino = await nextToken();
  await send(c(SUSTRATOS).ft.createBatch("Sustrato de encino y salvado (kg)", "Huamantla, Tlaxcala", 2000));
  const paja = await create(SUSTRATOS, "Sustrato de paja de trigo pasteurizada", 800, { kind: "insumo", unit: "kg", humidity: "65 %", treatment: "pasteurizado 70 °C" });
  const bolsas = await create(SUSTRATOS, "Bolsas de cultivo con filtro", 1000, { kind: "insumo", unit: "bolsas", size: "3 kg", filter: "0.2 µm" });
  const kits = await create(SUSTRATOS, "Kit estéril: placas Petri y bisturís", 200, { kind: "insumo", unit: "kits", content: "10 placas, 2 bisturís, guantes" });
  await event(SUSTRATOS, encino, "control:humedad-sustrato", GEO.sustratos, { notes: "Humedad 62 %, pH 6.1 antes de embolsar", ph: 6.1, humidity: 62 });
  await send(c(SUSTRATOS).ft.updateBatchStatus(encino, 1)); // InTransit

  await advance(2 * DAY);

  // 3. Envíos a la granja (uno rechazado y uno pendiente para la demo)
  await move(ESPORAS, GRANJA, reishiSp, 20);
  await move(ESPORAS, GRANJA, melenaSp, 20);
  await move(ESPORAS, GRANJA, shiitakeSp, 10);
  await move(SUSTRATOS, GRANJA, encino, 600);
  await move(SUSTRATOS, GRANJA, paja, 300);
  await move(SUSTRATOS, GRANJA, bolsas, 500);
  await move(SUSTRATOS, GRANJA, kits, 40);
  await move(SUSTRATOS, GRANJA, kits, 15, "reject"); // llegó con el sello roto
  await move(ESPORAS, GRANJA, shiitakeSp, 10, "pending");
  await send(c(GRANJA).ft.updateBatchStatus(encino, 2)); // Processing

  // certificados de origen (Autoridad)
  const exp = (await now()) + 365 * DAY;
  await send(c(LAB).ft.issueCertificate(encino, "Producto orgánico (LPO)", "Laboratorio de Salud Pública", "0x" + "ab".repeat(32), exp));
  await send(c(LAB).ft.issueCertificate(reishiSp, "Pureza de cepa (PCR)", "Laboratorio de Salud Pública", "0x" + "cd".repeat(32), exp));

  // 4. Granja: inoculación con balance de masas (consume insumos)
  const fotoInoc = await photo("Inoculación en cabina", "Flujo laminar, bolsas recién inoculadas", "insumo", 3);
  const bolsasReishi = await derive(GRANJA, "Bolsas inoculadas de Reishi", 120, { species: "Ganoderma lucidum", kind: "cultivo", unit: "bolsas", stage: "inoculacion" }, [[reishiSp, 6], [encino, 240], [bolsas, 120], [kits, 12]]);
  const bolsasMelena = await derive(GRANJA, "Bolsas inoculadas de Melena de león", 120, { species: "Hericium erinaceus", kind: "cultivo", unit: "bolsas", stage: "inoculacion" }, [[melenaSp, 6], [encino, 240], [bolsas, 120], [kits, 12]]);
  const bolsasShiitake = await derive(GRANJA, "Bolsas inoculadas de Shiitake", 100, { species: "Lentinula edodes", kind: "cultivo", unit: "bolsas", stage: "inoculacion" }, [[shiitakeSp, 5], [paja, 300], [bolsas, 100], [kits, 10]]);
  for (const b of [bolsasReishi, bolsasMelena, bolsasShiitake]) await stage(GRANJA, b, "inoculacion", GEO.granja, { hours: 4, photos: [fotoInoc] });

  await advance(18 * DAY);
  const fotoIncub = await photo("Incubación", "El micelio coloniza el sustrato", "insumo", 4);
  for (const b of [bolsasReishi, bolsasMelena, bolsasShiitake]) await stage(GRANJA, b, "incubacion", GEO.granja, { hours: 24, photos: [fotoIncub] });

  // 5. Alerta sanitaria: el laboratorio detecta Trichoderma en la paja → afecta al shiitake
  await advance(3 * DAY);
  await send(c(LAB).sc.recallToken(paja, "Contaminación por Trichoderma en el lote de paja"));
  await event(LAB, paja, "alerta:contaminacion", GEO.lab, { notes: "Muestra 2412-07 positiva en Trichoderma harzianum", severity: "alta" });

  await advance(9 * DAY);
  const fotoReishi = await photo("Fructificación de Reishi", "Cuerpos lacados, sala 2", "reishi", 3);
  const fotoMelena = await photo("Fructificación de Melena de león", "Espinas de 1 cm, sala 1", "melena", 3);
  await stage(GRANJA, bolsasReishi, "fructificacion", GEO.granja, { hours: 24, anomaly: true, photos: [fotoReishi], notes: "Bajada de humedad corregida en 40 min" });
  await stage(GRANJA, bolsasMelena, "fructificacion", GEO.granja, { hours: 24, photos: [fotoMelena] });

  // 6. Cosecha y secado
  await advance(6 * DAY);
  const cosechaReishi = await derive(GRANJA, "Cosecha de Reishi fresco", 60, { species: "Ganoderma lucidum", kind: "cosecha", unit: "kg" }, [[bolsasReishi, 120]]);
  const cosechaMelena = await derive(GRANJA, "Cosecha de Melena de león fresca", 90, { species: "Hericium erinaceus", kind: "cosecha", unit: "kg" }, [[bolsasMelena, 120]]);
  await stage(GRANJA, cosechaReishi, "cosecha", GEO.granja, { hours: 6, photos: [fotoReishi] });
  await stage(GRANJA, cosechaMelena, "cosecha", GEO.granja, { hours: 6, photos: [fotoMelena] });

  await advance(2 * DAY);
  const secoReishi = await derive(GRANJA, "Reishi deshidratado", 6000, { species: "Ganoderma lucidum", kind: "procesado", unit: "g", ratio: "10:1" }, [[cosechaReishi, 60]]);
  const secoMelena = await derive(GRANJA, "Melena de león deshidratada", 9000, { species: "Hericium erinaceus", kind: "procesado", unit: "g", ratio: "6.7:1" }, [[cosechaMelena, 60]]);
  await stage(GRANJA, secoReishi, "secado", GEO.granja, { hours: 18 });
  await stage(GRANJA, secoMelena, "secado", GEO.granja, { hours: 18 });

  // 7. Productos finales
  const fotoCaps = await photo("Cápsulas de extracto", "Frascos de 60 cápsulas de 500 mg", "reishi", 2);
  const capsReishi = await derive(GRANJA, "Cápsulas de Reishi 500 mg (frasco de 60)", 150, { species: "Ganoderma lucidum", kind: "producto", unit: "frascos", dose: "500 mg", lot: "CR-2412", bestBefore: "2028-12", photo: fotoCaps }, [[secoReishi, 4500]]);
  const capsMelena = await derive(GRANJA, "Cápsulas de Melena de león 500 mg (frasco de 60)", 150, { species: "Hericium erinaceus", kind: "producto", unit: "frascos", dose: "500 mg", lot: "CM-2412", bestBefore: "2028-12", photo: fotoCaps }, [[secoMelena, 4500]]);
  const sazonador = await derive(GRANJA, "Sazonador umami de hongos (frasco de 20 g)", 200, { species: "Hericium erinaceus", kind: "producto", unit: "frascos", recipe: "melena de león, sal de Colima, ajo negro", bestBefore: "2027-12" }, [[secoMelena, 4000]]);
  const bandejas = await derive(GRANJA, "Charola fresca de Melena de león 250 g", 120, { species: "Hericium erinaceus", kind: "producto", unit: "charolas", coldChain: "2-6 °C", bestBefore: "7 días" }, [[cosechaMelena, 30]]);
  for (const x of [capsReishi, capsMelena, sazonador, bandejas]) {
    await event(GRANJA, x, "envasado", GEO.granja, { notes: "Empacado y etiquetado con QR" });
    await send(c(GRANJA).ft.updateBatchStatus(x, 3)); // QualityCheck
  }
  const exp2 = (await now()) + 540 * DAY;
  await send(c(LAB).ft.issueCertificate(capsReishi, "Análisis microbiológico y metales pesados", "Laboratorio de Salud Pública", "0x" + "ef".repeat(32), exp2));
  await send(c(LAB).ft.issueCertificate(capsMelena, "Análisis microbiológico y metales pesados", "Laboratorio de Salud Pública", "0x" + "12".repeat(32), exp2));
  await send(c(LAB).ft.issueCertificate(bandejas, "Registro sanitario de alimento fresco", "Laboratorio de Salud Pública", "0x" + "34".repeat(32), (await now()) + 10 * DAY));

  // 8. Distribución B2B y B2C (cadena de frío para la charola)
  await advance(1 * DAY);
  for (const [tok, n] of [[capsReishi, 100], [capsMelena, 100], [sazonador, 150], [bandejas, 100]] as const) {
    await send(c(GRANJA).ft.updateBatchStatus(tok, 1)); // InTransit
    await move(GRANJA, DISTRIB, tok, n);
  }
  await stage(DISTRIB, bandejas, "transporte", GEO.distrib, { hours: 3, notes: "Camión refrigerado 4 °C" });
  await advance(1 * DAY);
  await move(DISTRIB, RESTAURANTE, bandejas, 30);
  await move(DISTRIB, RESTAURANTE, sazonador, 40);
  await move(DISTRIB, RESTAURANTE, capsReishi, 20, "pending");
  await send(c(DISTRIB).ft.updateBatchStatus(bandejas, 5)); // Delivered
  // el restaurante (Consumer) no es actor del TFM 1: su recepción queda en la transferencia aceptada

  // 9. Un certificado revocado (para enseñar el estado) y un intento bloqueado por la alerta
  const revoked = Number(await c(ADMIN).ft.nextCertificateId());
  await send(c(LAB).ft.issueCertificate(sazonador, "Etiquetado de alérgenos", "Laboratorio de Salud Pública", "0x" + "56".repeat(32), exp2));
  await send(c(LAB).ft.revokeCertificate(revoked, "Falta declarar el ajo en la etiqueta"));

  const chainTs = await now();
  console.log(`Semilla lista en ${((Date.now() - t0) / 1000).toFixed(1)} s · ${(await nextToken()) - 1} lotes · reloj de la cadena ${new Date(chainTs * 1000).toISOString()}`);
  console.log(`Productos: cápsulas reishi #${capsReishi}, cápsulas melena #${capsMelena}, sazonador #${sazonador}, charola #${bandejas}; alerta en #${paja} → #${bolsasShiitake}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
