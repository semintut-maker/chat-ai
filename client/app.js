/** @format */

const messagesBox = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const sendBtn = chatForm.querySelector("button");

let history = JSON.parse(localStorage.getItem("chatHistory") || "[]");
let busy = false;

for (const msg of history) {
  addMessage(msg.role, msg.content);
}

function saveHistory() {
  localStorage.setItem("chatHistory", JSON.stringify(history));
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  sendBtn.disabled = true;

  const text = userInput.value.trim();
  if (!text) {
    busy = false;
    sendBtn.disabled = false;
    return;
  }

  userInput.value = "";
  addMessage("user", text);
  history.push({ role: "user", content: text });
  saveHistory();

  const assistantEl = addMessage("assistant", "печатает...");
  let full = "";
  let firstToken = true;

  try {
    const res = await fetch("http://localhost:3001/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history }),
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6);
        if (payload === "[DONE]") continue;
        const { delta } = JSON.parse(payload);
        if (firstToken) {
          assistantEl.textContent = "";
          firstToken = false;
        }
        full += delta;
        assistantEl.textContent = full;
        messagesBox.scrollTop = messagesBox.scrollHeight;
      }
    }
  } catch (err) {
    assistantEl.textContent =
      "Ошибка: сервер не отвечает. Он запущен? (npm run dev в папке server)";
  }

  if (full) {
    history.push({ role: "assistant", content: full });
    saveHistory();
  } else {
    assistantEl.remove();
    history.pop();
    saveHistory();
  }

  busy = false;
  sendBtn.disabled = false;
});

function addMessage(role, text) {
  const el = document.createElement("div");
  el.className = `message ${role}`;
  el.textContent = text;
  messagesBox.appendChild(el);
  messagesBox.scrollTop = messagesBox.scrollHeight;
  return el;
}

document.getElementById("newChat").addEventListener("click", () => {
  history = [];
  saveHistory();
  messagesBox.innerHTML = "";
});
