(() => {
  const versionEl = document.getElementById("version");
  const versionNote = document.getElementById("versionNote");
  const downloadBtn = document.getElementById("downloadBtn");
  const downloadNote = document.getElementById("downloadNote");
  const getKey = document.getElementById("getKey");
  const keyNote = document.getElementById("keyNote");
  const localSetup = "../xevon/XevonSetup.exe";
  const releaseRe = /^https:\/\/github\.com\/opiumyyy\/Xevon\/releases\/download\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

  const showSetup = (url, note) => {
    downloadBtn.removeAttribute("aria-disabled");
    downloadBtn.removeAttribute("tabindex");
    downloadBtn.setAttribute("href", url);
    downloadBtn.classList.remove("is-disabled");
    downloadNote.textContent = note;
  };

  const hideSetup = (note) => {
    downloadBtn.setAttribute("aria-disabled", "true");
    downloadBtn.setAttribute("tabindex", "-1");
    downloadBtn.removeAttribute("href");
    downloadBtn.classList.add("is-disabled");
    downloadNote.textContent = note;
  };

  const checkLocalSetup = async () => {
    try {
      const res = await fetch(localSetup + "?ts=" + Date.now(), { method: "HEAD", cache: "no-store" });
      if (res.ok) {
        showSetup(localSetup, "The setup file is ready. Windows 10 or 11, 64-bit.");
      } else {
        hideSetup("The first build is not uploaded yet. Check back soon.");
      }
    } catch {
      hideSetup("Could not check the setup file. Try the download button.");
    }
  };

  const showRelease = async () => {
    let data = null;
    try {
      const res = await fetch("../xevon/version.json?ts=" + Date.now(), { cache: "no-store" });
      if (res.ok) data = await res.json();
    } catch {
      data = null;
    }

    const version = String(data && data.version ? data.version : "").trim();
    if (/^\d+(?:\.\d+){2,3}(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
      versionEl.textContent = version;
      versionNote.textContent = "The app checks this version on every start.";
    } else {
      versionEl.textContent = "Not published yet";
      versionNote.textContent = "The first build is not published yet.";
    }

    const setup = String(data && data.setup ? data.setup : "").trim();
    if (releaseRe.test(setup)) {
      showSetup(setup, "The setup file is on GitHub Releases. Windows 10 or 11, 64-bit.");
      return;
    }

    await checkLocalSetup();
  };

  const showKey = () => {
    const url = String(window.XEVON_KEY?.workInkUrl || "").trim();
    if (/^https:\/\/(?:www\.)?work\.ink\//i.test(url)) {
      getKey.href = url;
      getKey.target = "_blank";
      getKey.rel = "noopener";
      keyNote.textContent = "Free keys use Work.ink.";
    } else {
      keyNote.textContent = "The free key link is not open yet. Ask in Discord.";
    }
  };

  if (versionEl && versionNote && downloadBtn && downloadNote && getKey && keyNote) {
    showRelease();
    showKey();
  }
})();
