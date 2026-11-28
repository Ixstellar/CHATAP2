const ChatPrefs = {
  get() {
    return {
      username: localStorage.getItem("chatapp_user") || "User",
      role: localStorage.getItem("chatapp_role") || "Builder",
      theme: localStorage.getItem("chatapp_theme") || "theme-blue-white",
      rounded: localStorage.getItem("chatapp_rounded") !== "false",
      autoCompact: localStorage.getItem("chatapp_auto_compact") !== "false",
      compact: localStorage.getItem("chatapp_compact") === "true",
      synced: localStorage.getItem("chatapp_synced") !== "false",
      channel: localStorage.getItem("chatapp_channel") || "general",
      dmPeer: localStorage.getItem("chatapp_dm_peer") || "Alex",
      profile: {
        bio: localStorage.getItem("chatapp_bio") || "Building fast local web apps and testing sync.",
        joinedSince: localStorage.getItem("chatapp_joined") || "2026-08-01",
        frame: localStorage.getItem("chatapp_frame") || "frame-ring-blue",
        nameColor: localStorage.getItem("chatapp_name_color") || "",
        badge: localStorage.getItem("chatapp_badge") || "MEMBER",
        pfp: localStorage.getItem("chatapp_pfp") || ""
      }
    };
  },
  set(partial) {
    if (partial.username !== undefined) localStorage.setItem("chatapp_user", partial.username);
    if (partial.role !== undefined) localStorage.setItem("chatapp_role", partial.role);
    if (partial.theme !== undefined) localStorage.setItem("chatapp_theme", partial.theme);
    if (partial.rounded !== undefined) localStorage.setItem("chatapp_rounded", String(partial.rounded));
    if (partial.autoCompact !== undefined) localStorage.setItem("chatapp_auto_compact", String(partial.autoCompact));
    if (partial.compact !== undefined) localStorage.setItem("chatapp_compact", String(partial.compact));
    if (partial.synced !== undefined) localStorage.setItem("chatapp_synced", String(partial.synced));
    if (partial.channel !== undefined) localStorage.setItem("chatapp_channel", partial.channel);
    if (partial.dmPeer !== undefined) localStorage.setItem("chatapp_dm_peer", partial.dmPeer);
    if (partial.profile) {
      const p = partial.profile;
      if (p.bio !== undefined) localStorage.setItem("chatapp_bio", p.bio);
      if (p.joinedSince !== undefined) localStorage.setItem("chatapp_joined", p.joinedSince);
      if (p.frame !== undefined) localStorage.setItem("chatapp_frame", p.frame);
      if (p.nameColor !== undefined) localStorage.setItem("chatapp_name_color", p.nameColor);
      if (p.badge !== undefined) localStorage.setItem("chatapp_badge", p.badge);
      if (p.pfp !== undefined) localStorage.setItem("chatapp_pfp", p.pfp);
    }
  },
  updateAutoCompact() {
    const prefs = this.get();
    const isNarrowDesktop = prefs.autoCompact && window.innerWidth < 1120;
    document.body.classList.toggle("auto-compact", isNarrowDesktop);
    const badge = document.getElementById("compactBadge");
    if (badge) badge.classList.toggle("hidden", !isNarrowDesktop && !prefs.compact);
    return isNarrowDesktop;
  },
  applyVisuals() {
    const prefs = this.get();
    document.body.classList.remove("theme-blue-white", "theme-bw", "theme-obsidian");
    document.body.classList.add(prefs.theme);
    document.body.classList.toggle("rounded-ui", prefs.rounded);
    document.body.classList.toggle("compact-msgs", prefs.compact);
    this.updateAutoCompact();
  }
};

ChatPrefs.applyVisuals();
window.addEventListener("resize", () => ChatPrefs.updateAutoCompact());


