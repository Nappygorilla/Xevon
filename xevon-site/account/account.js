(() => {
  "use strict";

  const cfg = window.XEVON_ACCOUNTS || {};
  const ACCOUNTS_KEY = cfg.storageKey || "xevon.accounts.v1";
  const SESSION_KEY = cfg.sessionKey || "xevon.session.v1";
  const TEAM_CODES = cfg.teamCodes || {};
  const ITERATIONS = 210000;
  const MAX_FAILS = 5;
  const LOCK_MS = 30000;

  const roleRank = { reg: 1, dev: 2, staff: 3, owner: 4 };
  const roleInfo = {
    reg: {
      label: "Regular",
      title: "Regular account",
      text: "Keys, downloads and server news.",
      items: ["Free and lifetime keys", "Windows download", "Discord support"],
    },
    dev: {
      label: "Dev",
      title: "Dev account",
      text: "Build and release tools, plus everything in a regular account.",
      items: ["Release desk", "Update file template", "Every regular feature"],
    },
    staff: {
      label: "Staff",
      title: "Staff account",
      text: "Team overview and staff links, plus everything in a regular account.",
      items: ["Team overview", "Staff links", "Every regular feature"],
    },
    owner: {
      label: "Owner",
      title: "Owner account",
      text: "Build upload and every other tool.",
      items: ["Upload builds", "Release desk", "Team overview"],
    },
  };

  const $ = (id) => document.getElementById(id);
  const authPanel = $("authPanel");
  const dashboard = $("dashboard");
  const tabSignin = $("tabSignin");
  const tabCreate = $("tabCreate");
  const signinForm = $("signinForm");
  const createForm = $("createForm");
  const signinStatus = $("signinStatus");
  const createStatus = $("createStatus");
  const signinButton = $("signinButton");
  const createButton = $("createButton");
  const remember = $("remember");
  const rememberCreate = $("rememberCreate");

  const enc = new TextEncoder();
  let fails = 0;
  let lockUntil = 0;

  const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const fromB64 = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

  const randomSalt = () => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toB64(bytes);
  };

  const newId = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  };

  async function derive(password, saltB64) {
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: fromB64(saltB64), iterations: ITERATIONS, hash: "SHA-256" },
      key,
      256
    );
    return toB64(new Uint8Array(bits));
  }

  async function sha256Hex(text) {
    const digest = await crypto.subtle.digest("SHA-256", enc.encode(text));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function safeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let out = 0;
    for (let i = 0; i < a.length; i += 1) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
  }

  function readAccounts() {
    try {
      const data = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
      if (!Array.isArray(data)) return [];
      return data.filter((a) => a && a.id && a.email && a.salt && a.hash && roleRank[a.role]);
    } catch {
      return [];
    }
  }

  function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  function setStatus(element, text, type) {
    element.textContent = text;
    element.className = "acct-status" + (type ? " is-" + type : "");
  }

  function showTab(which, focusTab = false) {
    const create = which === "create";
    tabSignin.setAttribute("aria-selected", String(!create));
    tabCreate.setAttribute("aria-selected", String(create));
    tabSignin.tabIndex = create ? -1 : 0;
    tabCreate.tabIndex = create ? 0 : -1;
    signinForm.hidden = create;
    createForm.hidden = !create;
    const target = focusTab
      ? create
        ? tabCreate
        : tabSignin
      : create
        ? $("createName")
        : $("signinEmail");
    target.focus();
  }

  tabSignin.addEventListener("click", () => showTab("signin"));
  tabCreate.addEventListener("click", () => showTab("create"));

  document.querySelector(".acct-tabs").addEventListener("keydown", (event) => {
    const tabs = [tabSignin, tabCreate];
    const index = tabs.indexOf(document.activeElement);
    if (index === -1) return;
    let next = null;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    showTab(next === 1 ? "create" : "signin", true);
  });

  function startSession(id, rememberMe) {
    const data = JSON.stringify({
      id,
      exp: Date.now() + (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000,
    });
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (rememberMe ? localStorage : sessionStorage).setItem(SESSION_KEY, data);
  }

  function readSession() {
    try {
      const raw =
        localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      const session = JSON.parse(raw || "null");
      if (!session || !session.id || !session.exp || Date.now() > session.exp) {
        clearSession();
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function renderTeam(accounts) {
    const stats = $("teamStats");
    const list = $("teamList");
    stats.replaceChildren();
    list.replaceChildren();

    const count = (role) => accounts.filter((a) => a.role === role).length;
    [["All", accounts.length], ["Owner", count("owner")], ["Staff", count("staff")], ["Dev", count("dev")], ["Regular", count("reg")]].forEach(
      ([label, value]) => {
        const pill = document.createElement("span");
        pill.className = "stat-pill";
        const strong = document.createElement("strong");
        strong.textContent = String(value);
        pill.append(strong, " " + label);
        stats.append(pill);
      }
    );

    if (!accounts.length) {
      const empty = document.createElement("li");
      empty.className = "team-empty";
      empty.textContent = "No accounts in this browser yet.";
      list.append(empty);
      return;
    }

    accounts
      .slice()
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      .forEach((account) => {
        const row = document.createElement("li");
        row.className = "team-row";
        const name = document.createElement("span");
        name.className = "team-name";
        name.textContent = account.name;
        const badge = document.createElement("span");
        badge.className = "role-badge role-" + account.role;
        badge.textContent = roleInfo[account.role].label;
        row.append(name, badge);
        list.append(row);
      });
  }

  function enter(account, focusHeading = true) {
    $("accountHero").hidden = true;
    authPanel.hidden = true;
    dashboard.hidden = false;

    $("dashName").textContent = account.name;
    $("dashEmail").textContent = account.email;

    const badge = $("dashRole");
    badge.className = "role-badge role-" + account.role;
    badge.textContent = roleInfo[account.role].label;

    const info = roleInfo[account.role];
    $("accessTitle").textContent = info.title;
    $("accessText").textContent = info.text;

    const list = $("accessList");
    list.replaceChildren();
    info.items.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      list.append(li);
    });

    const rank = roleRank[account.role];
    document.querySelectorAll("[data-min-role]").forEach((section) => {
      section.hidden = rank < roleRank[section.dataset.minRole];
    });

    if (rank >= roleRank.staff) renderTeam(readAccounts());

    document.title = "Your account — Xevon";
    window.scrollTo(0, 0);
    if (focusHeading) $("dash-title").focus({ preventScroll: true });
  }

  function exit() {
    clearSession();
    $("accountHero").hidden = false;
    dashboard.hidden = true;
    authPanel.hidden = false;
    signinForm.reset();
    createForm.reset();
    remember.checked = true;
    rememberCreate.checked = true;
    setStatus(signinStatus, "", "");
    setStatus(createStatus, "", "");
    showTab("signin");
    window.scrollTo(0, 0);
  }

  $("signOut").addEventListener("click", exit);

  async function roleForCode(code) {
    if (!code) return "reg";
    const hash = await sha256Hex(code.trim().toUpperCase());
    if (TEAM_CODES.owner && safeEqual(hash, TEAM_CODES.owner)) return "owner";
    if (TEAM_CODES.dev && safeEqual(hash, TEAM_CODES.dev)) return "dev";
    if (TEAM_CODES.staff && safeEqual(hash, TEAM_CODES.staff)) return "staff";
    return null;
  }

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus(createStatus, "", "");

    const name = $("createName").value.trim();
    const email = $("createEmail").value.trim().toLowerCase();
    const password = $("createPassword").value;
    const repeat = $("createPassword2").value;
    const code = $("createCode").value;

    if (name.length < 2) {
      setStatus(createStatus, "Add a name with 2 or more characters.", "error");
      $("createName").focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus(createStatus, "Add a valid email.", "error");
      $("createEmail").focus();
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setStatus(createStatus, "The password needs 8 or more characters, a letter and a number.", "error");
      $("createPassword").focus();
      return;
    }
    if (password !== repeat) {
      setStatus(createStatus, "The passwords do not match.", "error");
      $("createPassword2").focus();
      return;
    }

    const accounts = readAccounts();
    if (accounts.some((a) => a.email === email)) {
      setStatus(createStatus, "This email already has an account here. Sign in.", "error");
      showTab("signin");
      $("signinEmail").value = email;
      return;
    }

    if (!crypto.subtle) {
      setStatus(createStatus, "This browser cannot save an account. Use a modern browser.", "error");
      return;
    }

    createButton.disabled = true;
    createButton.textContent = "Working...";
    try {
      const role = await roleForCode(code);
      if (!role) {
        setStatus(createStatus, "That team code is not valid.", "error");
        $("createCode").focus();
        return;
      }
      const salt = randomSalt();
      const hash = await derive(password, salt);
      const account = {
        id: newId(),
        name,
        email,
        salt,
        hash,
        role,
        createdAt: new Date().toISOString(),
      };
      accounts.push(account);
      saveAccounts(accounts);
      startSession(account.id, rememberCreate.checked);
      createForm.reset();
      setStatus(createStatus, "", "");
      enter(account);
    } catch {
      setStatus(createStatus, "The account was not saved. Try again.", "error");
    } finally {
      createButton.disabled = false;
      createButton.textContent = "Create account";
    }
  });

  signinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus(signinStatus, "", "");

    if (Date.now() < lockUntil) {
      const wait = Math.ceil((lockUntil - Date.now()) / 1000);
      setStatus(signinStatus, `Too many tries. Wait ${wait} seconds.`, "error");
      return;
    }

    const email = $("signinEmail").value.trim().toLowerCase();
    const password = $("signinPassword").value;
    const accounts = readAccounts();
    const account = accounts.find((a) => a.email === email);

    if (!account) {
      if (registerFail()) return;
      setStatus(signinStatus, "Email or password is not correct.", "error");
      return;
    }

    signinButton.disabled = true;
    signinButton.textContent = "Checking...";
    try {
      const hash = await derive(password, account.salt);
      if (!safeEqual(hash, account.hash)) {
        if (registerFail()) return;
        setStatus(signinStatus, "Email or password is not correct.", "error");
        return;
      }
      fails = 0;
      startSession(account.id, remember.checked);
      signinForm.reset();
      enter(account);
    } catch {
      setStatus(signinStatus, "Sign in failed. Try again.", "error");
    } finally {
      signinButton.disabled = false;
      signinButton.textContent = "Sign in";
    }
  });

  function registerFail() {
    fails += 1;
    if (fails >= MAX_FAILS) {
      fails = 0;
      lockUntil = Date.now() + LOCK_MS;
      setStatus(signinStatus, "Too many tries. Wait 30 seconds.", "error");
      return true;
    }
    return false;
  }

  $("copyManifest").addEventListener("click", async () => {
    const button = $("copyManifest");
    const text = $("manifest").textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select the text and copy";
    }
    setTimeout(() => {
      button.textContent = "Copy update file";
    }, 2200);
  });

  const OWNER_REPO = "opiumyyy/Xevon";
  const OWNER_EXE_MAX = 300 * 1024 * 1024;
  const ownerFile = { hash: "", size: 0 };

  const buildFile = $("buildFile");
  const fileInfo = $("fileInfo");
  const buildVersion = $("buildVersion");
  const buildTag = $("buildTag");
  const buildNotes = $("buildNotes");
  const makeVersion = $("makeVersion");
  const copyVersion = $("copyVersion");
  const versionFile = $("versionFile");
  const makeStatus = $("makeStatus");

  const sizeText = (bytes) =>
    bytes >= 1024 * 1024
      ? (bytes / (1024 * 1024)).toFixed(1) + " MB"
      : Math.max(1, Math.round(bytes / 1024)) + " KB";

  const clearVersionFile = () => {
    versionFile.hidden = true;
    copyVersion.disabled = true;
    setStatus(makeStatus, "", "");
  };

  buildFile.addEventListener("change", async () => {
    ownerFile.hash = "";
    ownerFile.size = 0;
    clearVersionFile();
    const file = buildFile.files && buildFile.files[0];
    if (!file) {
      fileInfo.textContent = "No file picked.";
      return;
    }
    if (!/\.exe$/i.test(file.name)) {
      fileInfo.textContent = "Pick the .exe setup file.";
      buildFile.value = "";
      return;
    }
    if (file.size > OWNER_EXE_MAX) {
      fileInfo.textContent = "This file is too big to check here. GitHub takes files up to 2 GB.";
      buildFile.value = "";
      return;
    }
    fileInfo.textContent = "Checking " + file.name + " ...";
    try {
      const buffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      ownerFile.hash = hash;
      ownerFile.size = file.size;
      fileInfo.textContent = file.name + " \u00b7 " + sizeText(file.size) + " \u00b7 SHA-256 " + hash;
    } catch {
      fileInfo.textContent = "Could not read the file. Try again.";
    }
  });

  [buildVersion, buildTag, buildNotes].forEach((input) => {
    input.addEventListener("input", clearVersionFile);
  });

  makeVersion.addEventListener("click", () => {
    setStatus(makeStatus, "", "");
    if (!ownerFile.hash) {
      setStatus(makeStatus, "Pick the .exe first.", "error");
      buildFile.focus();
      return;
    }
    const version = buildVersion.value.trim();
    if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
      setStatus(makeStatus, "Add a version like 1.1.0.", "error");
      buildVersion.focus();
      return;
    }
    const tag = buildTag.value.trim() || "v" + version;
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(tag)) {
      setStatus(makeStatus, "Use a tag like v1.1.0. Letters, numbers, dots and dashes only.", "error");
      buildTag.focus();
      return;
    }
    const base = "https://github.com/" + OWNER_REPO + "/releases/download/" + tag + "/";
    const data = {
      version,
      setup: base + "XevonSetup.exe",
      url: base + "Xevon-" + version + ".zip",
      sha256: ownerFile.hash,
      notes: buildNotes.value.trim() || "Update notes",
    };
    versionFile.textContent = JSON.stringify(data, null, 2) + "\n";
    versionFile.hidden = false;
    copyVersion.disabled = false;
    setStatus(makeStatus, "The version file is ready. Copy it and put it at xevon/version.json.");
  });

  copyVersion.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(versionFile.textContent);
      copyVersion.textContent = "Copied";
    } catch {
      copyVersion.textContent = "Select the text and copy";
    }
    setTimeout(() => {
      copyVersion.textContent = "Copy version file";
    }, 2200);
  });

  const session = readSession();
  if (session) {
    const account = readAccounts().find((a) => a.id === session.id);
    if (account) enter(account, false);
    else clearSession();
  }
})();
