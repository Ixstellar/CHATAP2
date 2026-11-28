const AuthManager = {
  getSession() {
    return {
      loggedIn: localStorage.getItem("chatapp_logged_in") === "true",
      autoLogin: localStorage.getItem("chatapp_auto_login") !== "false",
      token: localStorage.getItem("chatapp_auth_token") || "",
      username: localStorage.getItem("chatapp_user") || "",
      role: localStorage.getItem("chatapp_role") || "Builder"
    };
  },

  saveSession({ username, role, token, autoLogin = true, loggedIn = true }) {
    localStorage.setItem("chatapp_logged_in", String(loggedIn));
    localStorage.setItem("chatapp_auto_login", String(autoLogin));
    if (token) localStorage.setItem("chatapp_auth_token", token);
    if (username) localStorage.setItem("chatapp_user", username);
    if (role) localStorage.setItem("chatapp_role", role);
  },

  logout() {
    localStorage.setItem("chatapp_logged_in", "false");
    localStorage.setItem("chatapp_auto_login", "false");
  },

  // Ensures auto-logged-in session persists across page reloads without re-prompting
  ensureAutoSession() {
    const s = this.getSession();
    if (s.autoLogin && s.username) {
      if (!s.loggedIn) {
        this.saveSession({
          username: s.username,
          role: s.role,
          token: s.token || ("local-" + btoa(unescape(encodeURIComponent(s.username))).slice(0, 18)),
          autoLogin: true,
          loggedIn: true
        });
      }
      return this.getSession();
    }
    return s;
  }
};

AuthManager.ensureAutoSession();

(function bindAuthPage() {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;

  const signupForm = document.getElementById("signupForm");
  const showLoginTab = document.getElementById("showLoginTab");
  const showSignupTab = document.getElementById("showSignupTab");
  const activeSessionBox = document.getElementById("activeSessionBox");
  const sessionUserLabel = document.getElementById("sessionUserLabel");
  const signOutBtn = document.getElementById("signOutBtn");
  const authStatus = document.getElementById("authStatus");

  const loginUsername = document.getElementById("loginUsername");
  const loginRole = document.getElementById("loginRole");
  const autoLoginCheckbox = document.getElementById("autoLoginCheckbox");

  const signupUsername = document.getElementById("signupUsername");
  const signupRole = document.getElementById("signupRole");
  const signupBadge = document.getElementById("signupBadge");
  const signupBio = document.getElementById("signupBio");
  const signupAutoLoginCheckbox = document.getElementById("signupAutoLoginCheckbox");

  function setStatus(msg) {
    authStatus.textContent = msg;
    authStatus.classList.remove("hidden");
  }

  function refreshSessionCard() {
    const s = AuthManager.ensureAutoSession();
    if (s.loggedIn && s.username) {
      sessionUserLabel.textContent = s.username;
      activeSessionBox.classList.remove("hidden");
      loginUsername.value = s.username;
      loginRole.value = s.role || "Builder";
    } else {
      activeSessionBox.classList.add("hidden");
    }
  }

  showLoginTab.addEventListener("click", () => {
    showLoginTab.classList.add("active");
    showSignupTab.classList.remove("active");
    loginForm.classList.remove("hidden");
    signupForm.classList.add("hidden");
  });

  showSignupTab.addEventListener("click", () => {
    showSignupTab.classList.add("active");
    showLoginTab.classList.remove("active");
    signupForm.classList.remove("hidden");
    loginForm.classList.add("hidden");
  });

  signOutBtn.addEventListener("click", () => {
    AuthManager.logout();
    refreshSessionCard();
    setStatus("Signed out. Auto-login paused until you sign in again.");
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = loginUsername.value.trim();
    const role = loginRole.value;
    const autoLogin = autoLoginCheckbox.checked;
    if (!username) return;

    let token = "";
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, role })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        token = data.user.token || "";
        if (data.profile) {
          ChatPrefs.set({
            profile: {
              bio: data.profile.bio,
              joinedSince: data.profile.joinedSince,
              frame: data.profile.frame,
              nameColor: data.profile.nameColor,
              badge: data.profile.badge,
              pfp: data.profile.pfp
            }
          });
        }
      }
    } catch {
      // Offline fallback uses local session
    }

    AuthManager.saveSession({ username, role, token, autoLogin, loggedIn: true });
    window.location.href = "Main.html";
  });

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = signupUsername.value.trim();
    const role = signupRole.value;
    const badge = (signupBadge.value.trim() || "MEMBER").toUpperCase();
    const bio = signupBio.value.trim() || "New ChatApp account.";
    const autoLogin = signupAutoLoginCheckbox.checked;
    if (!username) return;

    let token = "";
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, role, badge, bio })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        token = data.user.token || "";
      }
    } catch {
      // Offline fallback
    }

    ChatPrefs.set({
      username,
      role,
      profile: {
        ...ChatPrefs.get().profile,
        bio,
        badge
      }
    });
    AuthManager.saveSession({ username, role, token, autoLogin, loggedIn: true });
    window.location.href = "Main.html";
  });

  refreshSessionCard();
})();
