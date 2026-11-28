const prefs = ChatPrefs.get();
const nameInput = document.getElementById("settingsUsername");
const roleSelect = document.getElementById("settingsRole");
const compactToggle = document.getElementById("compactModeToggle");
const roundedToggle = document.getElementById("roundedUiToggle");
const autoCompactToggle = document.getElementById("autoCompactToggle");
const statusBanner = document.getElementById("statusBanner");

nameInput.value = prefs.username;
roleSelect.value = prefs.role;
compactToggle.checked = prefs.compact;
roundedToggle.checked = prefs.rounded;
autoCompactToggle.checked = prefs.autoCompact;

function showStatus(msg) {
  statusBanner.textContent = msg;
  statusBanner.classList.remove("hidden");
}

document.querySelectorAll(".theme-card").forEach(card => {
  if (card.dataset.theme === prefs.theme) card.classList.add("active");
  card.addEventListener("click", () => {
    document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
    card.classList.add("active");
    ChatPrefs.set({ theme: card.dataset.theme });
    ChatPrefs.applyVisuals();
    showStatus(`Theme switched to ${card.dataset.theme}`);
  });
});

roundedToggle.addEventListener("change", () => {
  ChatPrefs.set({ rounded: roundedToggle.checked });
  ChatPrefs.applyVisuals();
  showStatus(roundedToggle.checked ? "Rounded UI enabled" : "Square UI enabled");
});

autoCompactToggle.addEventListener("change", () => {
  ChatPrefs.set({ autoCompact: autoCompactToggle.checked });
  ChatPrefs.applyVisuals();
});

nameInput.addEventListener("input", () => {
  ChatPrefs.set({ username: nameInput.value.trim() || "User" });
});

roleSelect.addEventListener("change", () => {
  ChatPrefs.set({ role: roleSelect.value });
  showStatus(`Role set to ${roleSelect.value}`);
});

compactToggle.addEventListener("change", () => {
  ChatPrefs.set({ compact: compactToggle.checked });
  ChatPrefs.applyVisuals();
});

document.getElementById("exportJsonBtn").addEventListener("click", async () => {
  const res = await fetch("/api/state");
  const data = await res.json();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "chatapp-v5-backup.json";
  a.click();
  URL.revokeObjectURL(url);
  showStatus("Exported chatapp-v5-backup.json");
});

document.getElementById("clearAllBtn").addEventListener("click", async () => {
  const res = await fetch("/api/clear", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  if (res.ok) {
    showStatus("All messages cleared");
    loadSystemStats();
  }
});

async function loadSystemStats() {
  const res = await fetch("/api/state");
  if (!res.ok) return;
  const data = await res.json();
  document.getElementById("sysUptime").textContent = `${data.telemetry.uptimeSec}s`;
  document.getElementById("sysTotalRam").textContent = `${data.telemetry.totalMemMB} MB`;
  document.getElementById("sysTotalMsgs").textContent = data.telemetry.totalMessages;
}

loadSystemStats();
