(async function initProfilePage() {
  const params = new URLSearchParams(window.location.search);
  const prefs = ChatPrefs.get();
  let serverProfiles = {};
  let knownUsers = ["Alex", "Maya", "Devon", "Sora"];

  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      serverProfiles = data.profiles || {};
      knownUsers = Array.from(new Set([prefs.username, ...(data.friends || []), ...Object.keys(serverProfiles)]));
    }
  } catch {
    // Offline fallback
  }

  let activeUser = params.get("user") || prefs.username || "User";
  let pendingPfp = ProfileSystem.resolveProfile(activeUser, serverProfiles).pfp || "";

  const pageNameInput = document.getElementById("pageNameInput");
  const pageBioInput = document.getElementById("pageBioInput");
  const pageJoinedInput = document.getElementById("pageJoinedInput");
  const pageBadgeInput = document.getElementById("pageBadgeInput");
  const pageFrameSelect = document.getElementById("pageFrameSelect");
  const pageColorInput = document.getElementById("pageColorInput");
  const pagePfpFile = document.getElementById("pagePfpFile");
  const pageResetPfpBtn = document.getElementById("pageResetPfpBtn");
  const pageSaveBtn = document.getElementById("pageSaveBtn");
  const statusEl = document.getElementById("profileSaveStatus");
  const editorCard = document.getElementById("selfEditorCard");
  const switchContainer = document.getElementById("userSwitchButtons");

  function renderPreview() {
    const prof = ProfileSystem.resolveProfile(activeUser, serverProfiles);
    const displayProf = { ...prof, pfp: pendingPfp };
    ProfileSystem.applyAvatarFrame(
      document.getElementById("pagePfpFrame"),
      document.getElementById("pagePfpImg"),
      document.getElementById("pagePfpFallback"),
      displayProf
    );
    const nameEl = document.getElementById("pageDisplayName");
    nameEl.textContent = displayProf.name;
    nameEl.style.color = displayProf.nameColor || "";
    document.getElementById("pageBadgePill").textContent = displayProf.badge || "MEMBER";
    document.getElementById("pageJoinedDate").textContent = displayProf.joinedSince || "2026-08-01";
    document.getElementById("pageBioText").textContent = displayProf.bio || "No bio set.";

    const isSelf = activeUser.toLowerCase() === (ChatPrefs.get().username || "User").toLowerCase();
    editorCard.classList.toggle("hidden", !isSelf);
    if (isSelf) {
      pageNameInput.value = ChatPrefs.get().username || "User";
      pageBioInput.value = displayProf.bio || "";
      pageJoinedInput.value = displayProf.joinedSince || "2026-08-01";
      pageBadgeInput.value = displayProf.badge || "MEMBER";
      pageFrameSelect.value = displayProf.frame || "frame-ring-blue";
      pageColorInput.value = displayProf.nameColor || "#2563eb";
    }
  }

  switchContainer.innerHTML = "";
  knownUsers.forEach(u => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.textContent = u;
    btn.addEventListener("click", () => {
      activeUser = u;
      pendingPfp = ProfileSystem.resolveProfile(activeUser, serverProfiles).pfp || "";
      renderPreview();
    });
    switchContainer.appendChild(btn);
  });

  pagePfpFile.addEventListener("change", () => {
    const file = pagePfpFile.files && pagePfpFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      pendingPfp = String(reader.result || "");
      renderPreview();
    };
    reader.readAsDataURL(file);
  });

  pageResetPfpBtn.addEventListener("click", () => {
    pendingPfp = "";
    pagePfpFile.value = "";
    renderPreview();
  });

  pageSaveBtn.addEventListener("click", async () => {
    const newName = (pageNameInput.value.trim() || "User").slice(0, 24);
    const bio = pageBioInput.value.trim();
    const joinedSince = pageJoinedInput.value || "2026-08-01";
    const badge = (pageBadgeInput.value.trim() || "MEMBER").toUpperCase();
    const frame = pageFrameSelect.value;
    const nameColor = pageColorInput.value;

    ChatPrefs.set({
      username: newName,
      profile: { bio, joinedSince, badge, frame, nameColor, pfp: pendingPfp }
    });
    activeUser = newName;

    try {
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, bio, joinedSince, badge, frame, nameColor, pfp: pendingPfp })
      });
    } catch {
      // Saved locally
    }

    statusEl.textContent = "Saved profile changes.";
    statusEl.classList.remove("hidden");
    renderPreview();
  });

  renderPreview();
})();
