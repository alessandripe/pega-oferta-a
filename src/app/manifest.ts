import type { MetadataRoute } from "next";
import { getConfigOperacao } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Manifesto do app: deixa o painel ser instalado no Android (Chrome > Instalar app), sem Play Store. */
export default function manifest(): MetadataRoute.Manifest {
  let nome = "Pega Oferta";
  try {
    nome = getConfigOperacao().nome_vitrine?.trim() || nome;
  } catch {
    /* banco ainda nao criado */
  }
  return {
    id: "/",
    name: nome,
    // Icone na tela inicial corta nomes longos: usa so a primeira palavra
    short_name: nome.length > 12 ? nome.split(/\s+/)[0] : nome,
    description: "Painel de ofertas: aprove, envie e poste ofertas pelo celular.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1e6b3a",
    theme_color: "#1e6b3a",
    lang: "pt-BR",
    icons: [
      { src: "/app/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Ofertas", url: "/ofertas", icons: [{ src: "/app/icone-192.png", sizes: "192x192" }] },
      { name: "Fila de envio", url: "/fila", icons: [{ src: "/app/icone-192.png", sizes: "192x192" }] },
    ],
  };
}
