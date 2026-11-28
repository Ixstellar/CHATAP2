const messagesList = document.getElementById("messagesList");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const usernameInput = document.getElementById("usernameInput");

const savedName = localStorage.getItem("chatapp_user") || "User";
usernameInput.value = savedName;

usernameInput.addEventListener("input", () => {
  localStorage.setItem("chatapp_user", usernameInput.value.trim() || "User");
});

function renderMessage(msg) {
  const item = document.createElement("div");
  item.className = "msg";

  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.textContent = `${msg.user} • ${msg.time}`;

  const body = document.createElement("div");
  body.textContent = msg.text;

  item.append(meta, body);
  messagesList.appendChild(item);
  messagesList.scrollTop = messagesList.scrollHeight;
}

async function loadMessages() {
  const res = await fetch("/api/messages");
  const list = await res.json();
  messagesList.innerHTML = "";
  list.forEach(renderMessage);
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;

  const user = usernameInput.value.trim() || "User";
  const res = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user, text })
  });

  if (res.ok) {
    const saved = await res.json();
    renderMessage(saved);
    messageInput.value = "";
  }
});

loadMessages();
setInterval(loadMessages, 2000);
