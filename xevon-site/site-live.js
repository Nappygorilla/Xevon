(() => {
  const section = document.getElementById("status");
  if (!section) return;
  const queryApi = new URLSearchParams(window.location.search).get("api");
  const api = String(window.XEVON_API_URL || queryApi || "").replace(/\/+$/, "");
  if (!api) return;
  section.hidden = false;

  const text = (id) => document.getElementById(id);
  const setPill = (id, value, positive) => {
    const element = text(id);
    if (!element) return;
    element.textContent = value;
    element.classList.toggle("is-ok", positive === true);
    element.classList.toggle("is-down", positive === false);
  };

  const load = async () => {
    try {
      const response = await fetch(`${api}/api/status`, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("status");
      const data = await response.json();
      const support = data.bots?.support?.online === true;
      const guard = data.bots?.mod?.online === true;
      setPill("live-support", support ? "Online" : "Offline", support);
      setPill("live-guard", guard ? "Online" : "Offline", guard);
      const mongo = data.database?.configured === true && data.database?.connected === true;
      setPill("live-store", mongo ? "MongoDB" : "Files", mongo ? true : null);
      setPill("live-tickets", String(data.stats?.tickets?.open ?? 0), null);
      const heading = text("live-text");
      if (heading) {
        heading.textContent = data.latestStatus?.message
          ? data.latestStatus.message
          : data.ready
            ? "All systems are online."
            : "Some services are waking up.";
      }
      const updates = await fetch(`${api}/api/updates?limit=1&type=update`).then((r) =>
        r.ok ? r.json() : null,
      );
      const update = updates?.updates?.[0];
      if (update) {
        const box = text("live-update");
        if (box) box.hidden = false;
        if (text("live-update-title")) text("live-update-title").textContent = update.title || "Update";
        if (text("live-update-body")) text("live-update-body").textContent = update.body || "";
        if (text("live-update-time")) {
          text("live-update-time").textContent = update.createdAt
            ? new Date(update.createdAt).toLocaleDateString()
            : "";
        }
      }
    } catch {
      const heading = text("live-text");
      if (heading) heading.textContent = "The status service is waking up. Try again in a minute.";
      setPill("live-support", "Unknown", null);
      setPill("live-guard", "Unknown", null);
      setPill("live-store", "Unknown", null);
    }
  };

  load();
  setInterval(load, 60000);
})();
