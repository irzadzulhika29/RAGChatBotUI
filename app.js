const API_BASE = window.__API_BASE__ || "https://irzadzulhika29-rag-chatbot-api.hf.space";

const messagesEl = document.getElementById("messages");
const composer = document.getElementById("composer");
const promptEl = document.getElementById("prompt");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const chips = document.querySelectorAll(".chip");

const STORAGE_KEY = "rag-chat-history";
const MAX_HISTORY = 20;

const state = {
  busy: false,
};

function nowLabel() {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createMessage(role, text, meta) {
  const li = document.createElement("li");
  li.className = `msg ${role === "user" ? "msg-user" : "msg-bot"}`;
  const content = document.createElement("div");
  content.textContent = text;
  const stamp = document.createElement("div");
  stamp.className = "msg-meta";
  stamp.textContent = meta || nowLabel();
  li.append(content, stamp);
  return li;
}

function appendMessage(role, text, meta) {
  const node = createMessage(role, text, meta);
  messagesEl.append(node);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return node;
}

function setBusy(isBusy) {
  state.busy = isBusy;
  sendBtn.disabled = isBusy;
  promptEl.disabled = isBusy;
}

function saveHistory() {
  const data = Array.from(messagesEl.querySelectorAll(".msg")).map((msg) => {
    const role = msg.classList.contains("msg-user") ? "user" : "bot";
    const text = msg.querySelector("div")?.textContent || "";
    return { role, text };
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data.slice(-MAX_HISTORY)));
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    data.forEach((item) => appendMessage(item.role, item.text));
  } catch (err) {
    console.warn("History gagal dimuat", err);
  }
}

function addGreeting() {
  if (messagesEl.children.length > 0) return;
  appendMessage("bot", "Halo! Tanyakan apa pun tentang data knowledge yang tersedia.", "Sekarang");
}

async function sendMessage(text) {
  setBusy(true);
  const typing = appendMessage("bot", "Mengetik...", "");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question: text }),
      signal: controller.signal,
    });

    const data = await res.json();
    typing.remove();

    if (!res.ok || data.status !== "ok") {
      const message = data?.message || "Terjadi kesalahan pada server.";
      appendMessage("bot", message, "Error");
    } else {
      appendMessage("bot", data.answer || "Maaf, saya belum punya jawaban.");
    }
  } catch (err) {
    typing.remove();
    const isAbort = err.name === "AbortError";
    appendMessage("bot", isAbort ? "Request timeout. Coba lagi ya." : "Gagal terhubung ke server.");
  } finally {
    clearTimeout(timeout);
    setBusy(false);
    saveHistory();
  }
}

function handleSubmit(event) {
  event.preventDefault();
  if (state.busy) return;
  const text = promptEl.value.trim();
  if (!text) return;
  appendMessage("user", text);
  promptEl.value = "";
  promptEl.style.height = "";
  sendMessage(text);
  saveHistory();
}

function handleResize() {
  promptEl.style.height = "";
  promptEl.style.height = Math.min(promptEl.scrollHeight, 160) + "px";
}

function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
  messagesEl.innerHTML = "";
  addGreeting();
}

composer.addEventListener("submit", handleSubmit);

promptEl.addEventListener("input", handleResize);

promptEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    composer.requestSubmit();
  }
});

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    promptEl.value = chip.textContent;
    handleResize();
    composer.requestSubmit();
  });
});

clearBtn.addEventListener("click", clearHistory);

loadHistory();
addGreeting();
