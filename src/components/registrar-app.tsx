"use client";

import { useEffect } from "react";

/** Registra o service worker (necessario para o Android oferecer "Instalar app"). */
export function RegistrarApp() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* sem app instalavel, o painel continua funcionando normal */
    });
  }, []);
  return null;
}
