import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: [".next*/**", "node_modules/**", "next-env.d.ts", "test-results/**"] },
  // las fotos vienen del backend por CID: next/image no aporta nada aquí
  { rules: { "@next/next/no-img-element": "off" } },
];
export default config;
