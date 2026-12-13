(() => {
  const versionEl = document.getElementById("version");
  const versionNote = document.getElementById("versionNote");
  const downloadBtn = document.getElementById("downloadBtn");
  const downloadNote = document.getElementById("downloadNote");
  const getKey = document.getElementById("getKey");
  const setupUrl = "../xevon/XevonSetup.exe";

  const showVersion = async () => {
    try {
      const res = await fetch("../xevon/version.json?ts=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("no manifest");
      const data = await res.json();
      const version = String(data.version || "").trim();
      if (/^\d+(?:\.\d+){2,3}(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
        versionEl.textContent = version;
        versionNote.textContent = "The app checks this version on every start.";
      } else {
        versionEl.textContent = "Not published yet";
        versionNote.textContent = "Upload your release version.json to show the version.";
      }
    } catch {
      versionEl.textContent = "Not published yet";
      versionNote.textContent = "Upload your release version.json to show the version.";
    }
  };

  const showSetup = async () => {
    try {
      const res = await fetch(setupUrl, { method: "HEAD", cache: "no-store" });
      if (res.ok) {
        downloadBtn.removeAttribute("aria-disabled");
        downloadBtn.removeAttribute("tabindex");
        downloadBtn.setAttribute("href", setupUrl);
        downloadBtn.classList.remove("is-disabled");
        downloadNote.textContent = "The setup file is ready. Windows 10 or 11, 64-bit.";
      } else {
        downloadBtn.setAttribute("aria-disabled", "true");
        downloadBtn.setAttribute("tabindex", "-1");
        downloadBtn.removeAttribute("href");
        downloadBtn.classList.add("is-disabled");
        downloadNote.textContent = "The first build is not uploaded yet. Check back soon.";
      }
    } catch {
      downloadNote.textContent = "Could not check the setup file. Try the download button.";
    }
  };

  const showKey = () => {
    const url = String(window.XEVON_KEY?.workInkUrl || "").trim();
    if (/^https:\/\/(?:www\.)?work\.ink\//i.test(url)) {
      getKey.href = url;
      getKey.target = "_blank";
      getKey.rel = "noopener";
    }
  };

  if (versionEl && versionNote && downloadBtn && downloadNote && getKey) {
    showVersion();
    showSetup();
    showKey();
  }
})();
