/* Vortex Digital secure panel gateway.
   The browser only holds the Supabase publishable key. Panel membership and
   protected dashboard data are enforced by Postgres RLS on every query. */
(function () {
  "use strict";

  const config = window.VX_PANEL_CONFIG || {};
  const panelKey = String(config.panelKey || "");
  const projectUrl = "https://hifyhtrjhxdmnujnviyh.supabase.co";
  const publishableKey = "sb_publishable_IE6vLS4nrbFLYluIR7q15Q__YRg1IeK";
  const lock = document.getElementById("vx-lock");
  const content = document.getElementById("vx-content");
  const form = document.getElementById("vx-auth-form");
  const emailInput = document.getElementById("vx-email");
  const passwordInput = document.getElementById("vx-password");
  const errorBox = document.getElementById("vx-error");
  const submitButton = document.getElementById("vx-enter");
  const logoutButton = document.getElementById("vx-logout");
  const toggleButton = document.getElementById("vx-password-toggle");
  let panelIsOpen = false;

  function showError(message) {
    if (errorBox) errorBox.textContent = message || "";
  }

  function setBusy(isBusy) {
    if (!submitButton) return;
    submitButton.disabled = isBusy;
    submitButton.setAttribute("aria-busy", isBusy ? "true" : "false");
    const label = submitButton.querySelector("[data-submit-label]");
    if (label) label.textContent = isBusy ? "Verifying account…" : "Sign in securely";
  }

  function showLogin(message) {
    panelIsOpen = false;
    if (content) content.style.display = "none";
    if (lock) lock.style.display = "grid";
    if (passwordInput) passwordInput.value = "";
    showError(message || "");
  }

  function formatMoney(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) return "0.00";
    return amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function applyPrivateData(data) {
    if (!data || typeof data !== "object") return;
    const personal = document.getElementById("abn-personal-balance");
    const company = document.getElementById("abn-company-balance");
    const note = document.getElementById("abn-company-note");
    if (personal) personal.textContent = formatMoney(data.personal_balance);
    if (company) company.textContent = formatMoney(data.company_balance);
    if (note && typeof data.balance_note === "string") note.textContent = data.balance_note;
  }

  function dispatchAuthorized(displayName, data) {
    window.dispatchEvent(new CustomEvent("vx:panel-authorized", {
      detail: { panelKey: panelKey, displayName: displayName, data: data || null }
    }));
  }

  if (!panelKey || !lock || !content || !form || !emailInput || !passwordInput || !errorBox || !submitButton) {
    console.error("Vortex panel gateway: required page elements or panel key are missing.");
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    showLogin("Secure sign-in could not load. Refresh the page and try again.");
    return;
  }

  const client = window.supabase.createClient(projectUrl, publishableKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false
    }
  });

  async function verifyAndOpen() {
    showError("Checking your account permissions…");
    const userResult = await client.auth.getUser();
    const user = userResult.data && userResult.data.user;
    if (userResult.error || !user) {
      showLogin("Your session could not be verified. Please sign in again.");
      return false;
    }

    const accessResult = await client
      .from("panel_access")
      .select("display_name")
      .eq("user_id", user.id)
      .eq("panel_key", panelKey)
      .eq("is_active", true)
      .maybeSingle();

    if (accessResult.error) {
      console.error("Panel permission check failed:", accessResult.error.message);
      showLogin("We could not verify panel access. Please try again.");
      return false;
    }

    if (!accessResult.data) {
      await client.auth.signOut({ scope: "local" });
      showLogin("This account is not assigned to this panel. Contact Vortex Digital management.");
      return false;
    }

    let privateData = null;
    if (config.requirePanelData) {
      const dataResult = await client
        .from("panel_data")
        .select("content")
        .eq("user_id", user.id)
        .eq("panel_key", panelKey)
        .maybeSingle();

      if (dataResult.error || !dataResult.data) {
        console.error("Private panel data could not be loaded:", dataResult.error && dataResult.error.message);
        await client.auth.signOut({ scope: "local" });
        showLogin("Your panel is assigned, but its private dashboard data is unavailable. Contact management.");
        return false;
      }
      privateData = dataResult.data.content || {};
      applyPrivateData(privateData);
    }

    if (lock) lock.style.display = "none";
    if (content) content.style.display = "block";
    panelIsOpen = true;
    showError("");
    dispatchAuthorized(accessResult.data.display_name || config.panelName || "Team Member", privateData);
    return true;
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (submitButton.disabled) return;
    showError("");
    setBusy(true);

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    if (!email || !password) {
      showError("Enter your work email and password to continue.");
      setBusy(false);
      return;
    }

    try {
      const result = await client.auth.signInWithPassword({ email: email, password: password });
      if (result.error) {
        showError("Sign-in failed. Check your email and password, then try again.");
        passwordInput.value = "";
        passwordInput.focus();
        return;
      }
      await verifyAndOpen();
    } catch (error) {
      console.error("Vortex sign-in failed:", error);
      showError("A connection issue occurred. Please try again.");
    } finally {
      setBusy(false);
    }
  });

  if (toggleButton) {
    toggleButton.addEventListener("click", function () {
      const reveal = passwordInput.type === "password";
      passwordInput.type = reveal ? "text" : "password";
      toggleButton.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
      toggleButton.setAttribute("aria-pressed", reveal ? "true" : "false");
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", async function () {
      logoutButton.disabled = true;
      try {
        const result = await client.auth.signOut({ scope: "local" });
        if (result.error) showLogin("Sign-out could not be confirmed. Please refresh the page.");
        else showLogin("");
      } catch (error) {
        console.error("Vortex sign-out failed:", error);
        showLogin("Sign-out could not be completed. Please refresh the page.");
      } finally {
        logoutButton.disabled = false;
      }
    });
  }

  client.auth.onAuthStateChange(function (event) {
    if (event === "SIGNED_OUT" && panelIsOpen) showLogin("");
  });

  (async function restoreSession() {
    try {
      const result = await client.auth.getSession();
      if (result.error) {
        showLogin("Your saved session could not be restored. Please sign in again.");
        return;
      }
      if (result.data && result.data.session) {
        setBusy(true);
        await verifyAndOpen();
        setBusy(false);
      } else {
        showLogin("");
      }
    } catch (error) {
      console.error("Vortex session restore failed:", error);
      showLogin("Unable to restore your session. Please sign in again.");
    }
  })();
})();
