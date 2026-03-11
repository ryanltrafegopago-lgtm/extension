/**
 * popup.js — Lógica da popup da extensão
 */

const extStatusEl = document.getElementById("ext-status");
const igStatusEl  = document.getElementById("ig-status");
const btnPanel    = document.getElementById("btn-open-panel");
const btnIg       = document.getElementById("btn-open-ig");

// ── Verificar status ao abrir popup ──────────────────────────────────────────
chrome.runtime.sendMessage({ type: "CHECK_IG_LOGIN" }, (response) => {
  // Extensão está viva (chegou aqui = service worker respondeu)
  setStatus(extStatusEl, "ok", "Extensão ativa");

  if (response?.igLoggedIn) {
    setStatus(igStatusEl, "ok", "Instagram: logado ✓");
  } else {
    setStatus(igStatusEl, "warn", "Instagram: não logado");
  }
});

// ── Botões ────────────────────────────────────────────────────────────────────
btnPanel.addEventListener("click", () => {
  chrome.tabs.create({ url: "http://localhost:8080/dashboard" });
});

btnIg.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.instagram.com/" });
});

// ── Helper ────────────────────────────────────────────────────────────────────
function setStatus(el, type, label) {
  el.className = `status-row ${type}`;
  const dotClass = type === "ok" ? "dot-green" : type === "warn" ? "dot-yellow" : "dot-red";
  el.innerHTML = `
    <span class="status-label">${label}</span>
    <span class="status-dot ${dotClass}"></span>
  `;
}
