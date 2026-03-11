/**
 * instagram.js — Content Script injetado em *://*.instagram.com/*
 *
 * Responsabilidade: Automatizar o envio de DMs diretas no Instagram
 * navegando pela UI via seletores de DOM.
 *
 * ATENÇÃO: Automação de DMs vai contra os Termos de Serviço do Instagram.
 * Use com moderação e pausas humanizadas para reduzir risco de bloqueio.
 */

console.log("[Lupus Leads] Injetado no Instagram ✅");

// ── Utilitários DOM ───────────────────────────────────────────────────────────

/** Aguarda um elemento aparecer no DOM */
function waitForElement(selector, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector);
    if (el) return resolve(el);

    const observer = new MutationObserver(() => {
      const found = document.querySelector(selector);
      if (found) {
        observer.disconnect();
        resolve(found);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout aguardando: ${selector}`));
    }, timeout);
  });
}

/** Dispara evento de input nativo (necessário para React synthetic events) */
function setNativeValue(element, value) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(element, value);
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Pausa aleatória para simular comportamento humano */
function humanDelay(min = 500, max = 1500) {
  const ms = min + Math.random() * (max - min);
  return new Promise((r) => setTimeout(r, ms));
}

// ── Função principal: enviar DM ───────────────────────────────────────────────

/**
 * Envia uma DM para um usuário do Instagram.
 * @param {string} username - Nome de usuário (sem @)
 * @param {string} mensagem - Texto da mensagem a enviar
 */
async function enviarDirect(username, mensagem) {
  console.log(`[Lupus Leads] Iniciando envio para @${username}...`);

  try {
    // 1. Navegar para a busca de usuário na DM
    const newDmUrl = `https://www.instagram.com/direct/new/`;
    if (!window.location.href.includes("/direct/")) {
      window.location.href = newDmUrl;
      await new Promise((r) => setTimeout(r, 3000));
    }

    await humanDelay(1000, 2000);

    // 2. Campo de busca do destinatário
    const searchInput = await waitForElement(
      'input[placeholder="Pesquisar..."], input[placeholder="Search..."]'
    );
    searchInput.focus();
    setNativeValue(searchInput, username);
    await humanDelay(800, 1500);

    // 3. Selecionar o primeiro resultado
    const firstResult = await waitForElement(
      '[role="listbox"] [role="option"]:first-child, div[data-testid="direct-thread-recipient-item"]'
    );
    firstResult.click();
    await humanDelay(600, 1200);

    // 4. Botão "Avançar" / "Next"
    const nextBtn = await waitForElement(
      'div[role="button"]:has(> div:first-child)',
    ).catch(() => null);

    // Tenta encontrar o botão de avançar pelo texto
    const buttons = [...document.querySelectorAll('[role="button"]')];
    const advancBtn = buttons.find(
      (b) => b.textContent?.trim() === "Avançar" || b.textContent?.trim() === "Next"
    );
    if (advancBtn) {
      advancBtn.click();
      await humanDelay(800, 1500);
    }

    // 5. Área de digitação da mensagem
    const msgArea = await waitForElement(
      'textarea[placeholder], div[contenteditable="true"][role="textbox"]'
    );
    msgArea.focus();
    await humanDelay(300, 700);

    // Substitui variáveis
    const msgFinal = mensagem.replace(/\{@username\}/gi, `@${username}`);

    if (msgArea.tagName === "TEXTAREA") {
      setNativeValue(msgArea, msgFinal);
    } else {
      // contenteditable
      msgArea.textContent = msgFinal;
      msgArea.dispatchEvent(new Event("input", { bubbles: true }));
    }

    await humanDelay(500, 1000);

    // 6. Enviar — Enter ou botão Enviar
    msgArea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await humanDelay(400, 800);

    // Tenta também clicar no botão de envio se existir
    const sendBtn = [...document.querySelectorAll('[role="button"]')].find(
      (b) => b.textContent?.trim() === "Enviar" || b.textContent?.trim() === "Send"
    );
    if (sendBtn) sendBtn.click();

    console.log(`[Lupus Leads] DM enviada para @${username} ✅`);
    return { success: true, username };

  } catch (err) {
    console.error(`[Lupus Leads] Erro ao enviar para @${username}:`, err.message);
    return { success: false, username, error: err.message };
  }
}

// ── Listener de mensagens do Background ──────────────────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "SEND_DM") {
    enviarDirect(message.username, message.text)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // canal assíncrono
  }
});
