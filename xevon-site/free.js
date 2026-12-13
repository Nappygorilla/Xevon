(() => {
  const config = window.XEVON_KEY || {};
  const params = new URLSearchParams(window.location.search);
  const token = String(params.get("token") || "").trim();
  const api = String(config.apiUrl || window.XEVON_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const workInkUrl = String(config.workInkUrl || "").trim();
  const workInkOk = /^https:\/\/(www\.)?work\.ink\/\S+$/i.test(workInkUrl);

  const start = document.getElementById("start");
  const status = document.getElementById("status");
  const keyBox = document.getElementById("keybox");
  const keyText = document.getElementById("key");
  const copy = document.getElementById("copy");

  const setStatus = (text) => {
    status.textContent = text;
  };

  const showKey = (key) => {
    keyText.textContent = key;
    keyBox.hidden = false;
    start.hidden = true;
    setStatus("Your key is ready. Save it now.");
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
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
      setStatus("This link is not valid. Start again.");
      start.hidden = false;
      return;
    }
    if (!api) {
      setStatus("The key service is not ready yet. Try again later.");
      return;
    }
    setStatus("Checking your step...");
    fetch(api + "/api/keys/free", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => ({ ok: response.ok, data: await response.json().catch(() => null) }))
      .then(({ ok, data }) => {
        if (ok && data && data.key) {
          window.history.replaceState(null, "", "free.html");
          showKey(data.key);
          return;
        }
        setStatus((data && data.error) || "The step is not complete. Start again.");
        start.hidden = false;
      })
      .catch(() => {
        setStatus("The key service is waking up. Try again in a minute.");
        start.hidden = false;
      });
    return;
  }

  if (workInkOk) {
    setStatus("Complete one Work.ink step. Then the key shows here.");
  } else {
    setStatus("Free keys are not open yet.");
  }
})();
