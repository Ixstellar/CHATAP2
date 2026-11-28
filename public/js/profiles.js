const ProfileSystem = {
  modalEl: null,
  editorSection: null,
  currentInspectName: null,

  getSelfProfile() {
    const prefs = ChatPrefs.get();
    return {
      name: prefs.username || "User",
      bio: prefs.profile.bio || "",
      joinedSince: prefs.profile.joinedSince || "2026-08-01",
      frame: prefs.profile.frame || "frame-ring-blue",
      nameColor: prefs.profile.nameColor || "",
      badge: prefs.profile.badge || "MEMBER",
      pfp: prefs.profile.pfp || ""
    };
  },

  resolveProfile(username, serverProfiles = {}) {
    const cleanName = String(username || "User").trim() || "User";
    const self = this.getSelfProfile();
    if (cleanName.toLowerCase() === self.name.toLowerCase()) {
      return { ...self, name: cleanName };
    }
    const remote = serverProfiles[cleanName] || {};
    return {
      name: cleanName,
      bio: remote.bio || "Active member in local ChatApp workspace.",
      joinedSince: remote.joinedSince || "2026-07-15",
      frame: remote.frame || "frame-ring-blue",
      nameColor: remote.nameColor || "",
      badge: remote.badge || "MEMBER",
      pfp: remote.pfp || ""
    };
  },

  applyAvatarFrame(frameEl, imgEl, fallbackEl, profile) {
    if (!frameEl || !imgEl || !fallbackEl) return;
    frameEl.classList.remove(
      "frame-ring-blue",
      "frame-ring-cyan",
      "frame-ring-gold",
      "frame-ring-emerald",
      "frame-ring-violet",
      "frame-ring-bw"
    );
    frameEl.classList.add(profile.frame || "frame-ring-blue");

    if (profile.pfp) {
      imgEl.src = profile.pfp;
      imgEl.classList.remove("hidden");
      fallbackEl.classList.add("hidden");
    } else {
      imgEl.src = "";
      imgEl.classList.add("hidden");
      fallbackEl.classList.remove("hidden");
      fallbackEl.textContent = (profile.name || "US").slice(0, 2).toUpperCase();
    }
  },

  syncCornerCard(serverProfiles = {}) {
    const self = this.resolveProfile(ChatPrefs.get().username, serverProfiles);
    const cornerFrame = document.getElementById("cornerPfpFrame");
    const cornerImg = document.getElementById("cornerPfpImg");
    const cornerFallback = document.getElementById("cornerPfpFallback");
    const cornerName = document.getElementById("cornerNameDisplay");
    const cornerBadge = document.getElementById("cornerBadgeDisplay");

    this.applyAvatarFrame(cornerFrame, cornerImg, cornerFallback, self);
    if (cornerName) {
      cornerName.textContent = self.name;
      cornerName.style.color = self.nameColor || "";
    }
    if (cornerBadge) {
      cornerBadge.textContent = self.badge || "MEMBER";
    }
  },

  open(username, serverProfiles = {}) {
    const selfName = ChatPrefs.get().username || "User";
    const targetName = String(username || selfName).trim() || selfName;
    const isSelf = targetName.toLowerCase() === selfName.toLowerCase();
    const prof = this.resolveProfile(targetName, serverProfiles);
    this.currentInspectName = targetName;

    const modal = document.getElementById("profileModalBackdrop");
    const titleEl = document.getElementById("profileModalTitle");
    const nameEl = document.getElementById("modalDisplayName");
    const badgeEl = document.getElementById("modalBadgePill");
    const joinedEl = document.getElementById("modalJoinedDate");
    const bioViewEl = document.getElementById("modalBioText");
    const frameEl = document.getElementById("modalPfpFrame");
    const imgEl = document.getElementById("modalPfpImg");
    const fallbackEl = document.getElementById("modalPfpFallback");
    const editorBox = document.getElementById("profileEditorSection");

    if (!modal) return;
    titleEl.textContent = isSelf ? "My Profile (Right-Corner Desktop)" : `${prof.name}'s Profile`;
    nameEl.textContent = prof.name;
    nameEl.style.color = prof.nameColor || "";
    badgeEl.textContent = prof.badge || "MEMBER";
    joinedEl.textContent = prof.joinedSince || "2026-08-01";
    bioViewEl.textContent = prof.bio || "No bio set.";
    this.applyAvatarFrame(frameEl, imgEl, fallbackEl, prof);

    if (isSelf && editorBox) {
      editorBox.classList.remove("hidden");
      document.getElementById("editBioInput").value = prof.bio || "";
      document.getElementById("editJoinedInput").value = prof.joinedSince || "2026-08-01";
      document.getElementById("editBadgeInput").value = prof.badge || "MEMBER";
      document.getElementById("editFrameSelect").value = prof.frame || "frame-ring-blue";
      document.getElementById("editNameColorInput").value = prof.nameColor || "#2563eb";
    } else if (editorBox) {
      editorBox.classList.add("hidden");
    }

    modal.classList.remove("hidden");
  },

  close() {
    const modal = document.getElementById("profileModalBackdrop");
    if (modal) modal.classList.add("hidden");
  },

  bindEvents(onSaved) {
    const cornerCard = document.getElementById("rightCornerProfile");
    const closeBtn = document.getElementById("closeProfileModalBtn");
    const backdrop = document.getElementById("profileModalBackdrop");
    const fileInput = document.getElementById("editPfpFileInput");
    const resetPfpBtn = document.getElementById("resetPfpBtn");
    const saveBtn = document.getElementById("saveProfileBtn");

    let pendingPfp = ChatPrefs.get().profile.pfp || "";

    if (cornerCard) {
      cornerCard.addEventListener("click", () => {
        pendingPfp = ChatPrefs.get().profile.pfp || "";
        this.open(ChatPrefs.get().username);
      });
    }

    if (closeBtn) closeBtn.addEventListener("click", () => this.close());
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) this.close();
      });
    }

    if (fileInput) {
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          pendingPfp = String(reader.result || "");
          const previewProf = {
            ...this.getSelfProfile(),
            pfp: pendingPfp,
            frame: document.getElementById("editFrameSelect").value
          };
          this.applyAvatarFrame(
            document.getElementById("modalPfpFrame"),
            document.getElementById("modalPfpImg"),
            document.getElementById("modalPfpFallback"),
            previewProf
          );
        };
        reader.readAsDataURL(file);
      });
    }

    if (resetPfpBtn) {
      resetPfpBtn.addEventListener("click", () => {
        pendingPfp = "";
        if (fileInput) fileInput.value = "";
        const previewProf = { ...this.getSelfProfile(), pfp: "" };
        this.applyAvatarFrame(
          document.getElementById("modalPfpFrame"),
          document.getElementById("modalPfpImg"),
          document.getElementById("modalPfpFallback"),
          previewProf
        );
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const currentPrefs = ChatPrefs.get();
        const bio = document.getElementById("editBioInput").value.trim();
        const joinedSince = document.getElementById("editJoinedInput").value || currentPrefs.profile.joinedSince;
        const badge = (document.getElementById("editBadgeInput").value.trim() || "MEMBER").toUpperCase();
        const frame = document.getElementById("editFrameSelect").value;
        const nameColor = document.getElementById("editNameColorInput").value;
        const pfp = pendingPfp !== undefined ? pendingPfp : currentPrefs.profile.pfp;

        ChatPrefs.set({
          profile: { bio, joinedSince, badge, frame, nameColor, pfp }
        });

        try {
          await fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: currentPrefs.username,
              bio,
              joinedSince,
              badge,
              frame,
              nameColor,
              pfp
            })
          });
        } catch {
          // Local prefs remain saved even if offline/de-synced
        }

        if (typeof onSaved === "function") await onSaved();
        this.open(currentPrefs.username);
      });
    }
  }
};
