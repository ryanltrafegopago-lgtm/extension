/**
 * background.js — Service Worker da Extensão Lupus Leads
 *
 * Responsabilidades:
 *  - Verificar se o usuário está logado no Instagram
 *  - Repassar comandos de disparo de DM para o content script do Instagram
 *  - Notificar o painel com o resultado de cada envio via chrome.tabs.sendMessage
 */

// ── Listener principal ────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  // Ping do web app via content.js — verifica se extensão está viva
  if (message.type === "LUPUS_PING_BG") {
    checkInstagramLogin().then((igLoggedIn) => {
      sendResponse({ alive: true, igLoggedIn });
    });
    return true; // canal assíncrono
  }

  // Popup verifica login no Instagram
  if (message.type === "CHECK_IG_LOGIN") {
    checkInstagramLogin().then((igLoggedIn) => {
      sendResponse({ igLoggedIn });
    });
    return true;
  }

  // Disparo de DM — ACK imediato; resultado volta via LUPUS_DM_RESULT
  if (message.type === "SEND_DM") {
    const { username, text, jobId } = message;
    const senderTabId = sender.tab?.id ?? null;

    // Resposta imediata de recebimento
    sendResponse({ ack: true, jobId });

    // Processa e notifica o painel com o resultado real
    dispatchDM(username, text).then((result) => {
      if (senderTabId !== null) {
        chrome.tabs.sendMessage(senderTabId, {
          type: "LUPUS_DM_RESULT",
          jobId: jobId ?? null,
          success: result.success,
          username,
          error: result.error ?? null,
        }).catch(() => {}); // aba pode ter sido fechada
      }
    });

    return false; // sendResponse já foi chamado
  }

  // Cancelamento — o loop fica no BotePage, não há fila aqui
  if (message.type === "CANCEL_QUEUE") {
    sendResponse({ cancelled: true });
    return false;
  }
});

// ── Verificar login no Instagram ──────────────────────────────────────────────
async function checkInstagramLogin() {
  return new Promise((resolve) => {
    chrome.tabs.query({ url: "*://*.instagram.com/*" }, async (tabs) => {
      if (!tabs || tabs.length === 0) {
        resolve(false);
        return;
      }

      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: () => {
            // sessionid cookie = sessão ativa no Instagram
            return (
              document.cookie.includes("sessionid") ||
              !!document.querySelector('a[href="/direct/inbox/"]') ||
              !!document.querySelector('[aria-label="Direct"]')
            );
          },
        });
        resolve(results?.[0]?.result === true);
      } catch {
        resolve(false);
      }
    });
  });
}

// ── Despachar DM para o content script do Instagram ──────────────────────────
async function dispatchDM(username, text) {
  return new Promise((resolve) => {
    chrome.tabs.query({ url: "*://*.instagram.com/*" }, async (tabs) => {
      let tabId;

      if (!tabs || tabs.length === 0) {
        // Abre aba do Instagram em segundo plano
        try {
          const tab = await chrome.tabs.create({
            url: "https://www.instagram.com/direct/new/",
            active: false,
          });
          tabId = tab.id;
          await waitForTabLoad(tabId);
          // Aguarda o instagram.js inicializar após o carregamento
          await sleep(2500);
        } catch (err) {
          resolve({ success: false, error: err.message });
          return;
        }
      } else {
        tabId = tabs[0].id;
      }

      chrome.tabs.sendMessage(
        tabId,
        { type: "SEND_DM", username, text },
        (response) => {
          if (chrome.runtime.lastError) {
            resolve({ success: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(response ?? { success: false, error: "Sem resposta do instagram.js" });
        }
      );
    });
  });
}

// ── Utilitários ───────────────────────────────────────────────────────────────
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.onUpdated.addListener(function listener(id, info) {
      if (id === tabId && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    });
  });
}

console.log("[Lupus Leads] Service Worker iniciado ✅");
