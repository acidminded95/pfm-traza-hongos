import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Web3Provider } from "@/contexts/Web3Context";
import { Header } from "@/components/Header";
import { Bounce } from "@/components/Bounce";
import { ChatWidget } from "@/components/ChatWidget";

export const metadata: Metadata = {
  title: "Micelio · Trazabilidad de hongos en Ethereum",
  description: "Del frasco a la espora: cada lote de hongos, sus insumos, sus etapas y sus certificados, registrados en Ethereum.",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f0fd" },
    { media: "(prefers-color-scheme: dark)", color: "#170d1f" },
  ],
};

// se ejecuta antes de pintar, para que el tema elegido no parpadee al cargar
const THEME = `(function(){var r=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)"),k="micelio:theme",t=null;try{t=localStorage.getItem(k)}catch(e){}
if(t==="light"||t==="dark")r.dataset.theme=t;function f(){var c=r.dataset.theme;r.toggleAttribute("data-dark",c?c==="dark":m.matches)}f();m.addEventListener("change",f)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="min-h-screen max-[719px]:pb-[72px]">
        <Web3Provider>
          <Header />
          <Bounce className="mx-auto max-w-[1330px] px-4 pb-28 pt-8 sm:px-8 sm:pt-11 lg:px-14">{children}</Bounce>
          <ChatWidget />
        </Web3Provider>
      </body>
    </html>
  );
}
