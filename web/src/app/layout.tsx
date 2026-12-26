import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { Web3Provider } from "@/contexts/Web3Context";
import { Header } from "@/components/Header";
import { ChatWidget } from "@/components/ChatWidget";

export const metadata: Metadata = {
  title: "Micelio · Trazabilidad de hongos en Ethereum",
  description: "Del frasco a la espora: cada lote de hongos, sus insumos, sus etapas y sus certificados, registrados en Ethereum.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen">
        <Web3Provider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 pb-24 pt-8">{children}</main>
          <ChatWidget />
        </Web3Provider>
      </body>
    </html>
  );
}
