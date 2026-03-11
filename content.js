/**
 * content.js — Injetado nas páginas do Web App (localhost:8080 / lupusleads.com)
 *
 * Responsabilidade: Fazer a ponte entre o React App e o Background Service Worker.
 * Injeta a flag __LUPUS_LEADS_EXT__ na window para que o painel detecte a extensão.
 */

// ── 1. Injeta flag de presença na window do web app ───────────────────────────
window.__LUPUS_LEADS_EXT__ = {
  version: "1.0.0",
  ready: true,
};

// ── 2. Escuta pings do painel React ───────────────────────────────────────────
window.addEventListener("message", (event) => {
  // Garante que a mensagem vem da própria página
  if (event.source !== window) return;
  if (!event.data || event.data.type !== "LUPUS_PING") return;

  // Repassa para o background e retorna o PONG com status do Instagram
  chrome.runtime.sendMessage({ type: "LUPUS_PING_BG" }, (response) => {
    if (chrome.runtime.lastError) {
      // Service worker dormindo — tenta acordar
      window.postMessage(
        { type: "LUPUS_PONG", alive: false, igLoggedIn: false, version: "1.0.0" },
        "*"
      );
      return;
    }

    window.postMessage(
      {
        type: "LUPUS_PONG",
        alive: true,
        igLoggedIn: response?.igLoggedIn ?? false,
        version: response?.version ?? "1.0.0",
      },
      "*"
    );
  });
});

// ── 3. Escuta comandos de disparo do painel ───────────────────────────────────
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (!event.data || event.data.type !== "LUPUS_SEND_DM") return;

  const { username, text, jobId } = event.data;

  chrome.runtime.sendMessage({ type: "SEND_DM", username, text }, (response) => {
    window.postMessage(
      { type: "LUPUS_SEND_DM_ACK", jobId, queued: response?.queued ?? false },
      "*"
    );
  });
});

console.log("[Lupus Leads] Extensão conectada ao painel ✅");
