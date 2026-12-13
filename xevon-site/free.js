(() => {
  const config = window.XEVON_KEY || {};
  const params = new URLSearchParams(window.location.search);
  const token = String(params.get("token") || "").trim();
  const workInkUrl = String(config.workInkUrl || "").trim();
  const workInkOk =
    workInkUrl.startsWith("https://work.ink/") ||
    workInkUrl.startsWith("https://www.work.ink/");
  const uuidOk = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const start = document.getElementById("start");
  const status = document.getElementById("status");
  const keyBox = document.getElementById("keybox");
  const keyText = document.getElementById("key");
  const copy = document.getElementById("copy");
  keyBox.hidden = true;

  const setStatus = (text) => {
    status.textContent = text;
  };

  start.disabled = !workInkOk;
  start.addEventListener("click", () => {
    if (workInkOk) window.location.href = workInkUrl;
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(keyText.textContent || "");
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Select the key and copy it";
    }
  });

  if (token) {
    start.hidden = true;
    if (!uuidOk.test(token)) {
      setStatus("This link is not valid. Start again.");
      start.hidden = false;
      return;
    }
    keyText.textContent = token;
    keyBox.hidden = false;
    setStatus("Your key is ready. Copy it now.");
    window.history.replaceState(null, "", "free.html");
    return;
  }

  if (workInkOk) {
    setStatus("Complete one Work.ink step. The key shows here.");
  } else {
    setStatus("Free keys are not open yet.");
  }
})();
