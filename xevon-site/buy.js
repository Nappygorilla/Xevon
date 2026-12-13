(() => {
  const cfg = window.XEVON_BUY ?? {};
  const sa = cfg.sellAuth ?? {};
  const price = document.querySelector("[data-price-value]")?.textContent?.trim() ?? "";

  const pay = document.getElementById("pay");
  const orderTotal = document.getElementById("orderTotal");
  const payLabel = document.getElementById("payLabel");
  const payNote = document.getElementById("payNote");
  const paid = document.getElementById("paid");
  const secure = document.getElementById("secure");

  if (!pay) return;

  if (price && orderTotal) orderTotal.textContent = price;

  const shopUrl = (() => {
    let value = (sa.shopUrl ?? "").trim().replace(/\/+$/, "");
    if (!value) return "";
    if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
    try {
      return new URL(value).origin;
    } catch {
      return "";
    }
  })();

  const shopId = Number(sa.shopId) || 0;
  const productId = Number(sa.productId) || 0;
  const variantId = Number(sa.variantId) || 0;
  const checkoutUrl = (cfg.checkoutUrl ?? "").trim();

  const missing = [];
  if (!shopId) missing.push("sellAuth.shopId");
  if (!shopUrl) missing.push("sellAuth.shopUrl");
  if (!productId) missing.push("sellAuth.productId");
  if (missing.length) {
    console.info(`[Xevon] Checkout setup incomplete: ${missing.join(", ")}. Edit buy-config.js.`);
  }

  const setReady = () => {
    pay.disabled = false;
    if (payLabel) payLabel.textContent = price ? `Pay ${price}` : "Pay now";
    if (payNote) payNote.textContent = "You will pay in a secure checkout on this page. No account needed. Payment methods show at checkout.";
    if (secure) secure.hidden = false;
  };

  const showFallback = () => {
    setReady();
    pay.addEventListener("click", () => {
      location.href = checkoutUrl;
    });
  };

  if (missing.length) {
    if (checkoutUrl) {
      showFallback();
    } else {
      pay.disabled = true;
      if (payLabel) payLabel.textContent = "Checkout opens soon";
    }
    return;
  }

  const loadEmbed = () =>
    new Promise((resolve, reject) => {
      if (window.sellAuth?.open) {
        resolve();
        return;
      }

      const existing = document.querySelector('script[src*="static.sellauth.com/embed"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", () => reject(new Error("embed failed to load")), { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = "https://static.sellauth.com/embed/v3.min.js";
      script.defer = true;
      script.onload = () => {
        if (window.sellAuth?.open) resolve();
        else reject(new Error("embed did not start"));
      };
      script.onerror = () => reject(new Error("embed failed to load"));
      document.head.append(script);
    });

  const openCheckout = () => {
    try {
      const cart = [{ productId, quantity: 1 }];
      if (variantId) cart[0].variantId = variantId;

      window.sellAuth.open({
        shopId,
        shopUrl,
        cart,
        theme: "dark"
      });
    } catch {
      if (checkoutUrl) {
        location.href = checkoutUrl;
      } else if (payNote) {
        payNote.textContent = "The checkout did not open. Refresh the page and try again.";
      }
    }
  };

  document.addEventListener("sellauth:success", () => {
    if (paid) {
      paid.hidden = false;
      paid.scrollIntoView({ block: "center" });
    }
  });

  loadEmbed()
    .then(() => {
      setReady();
      pay.addEventListener("click", openCheckout);
    })
    .catch(() => {
      if (checkoutUrl) {
        showFallback();
        return;
      }
      pay.disabled = true;
      if (payLabel) payLabel.textContent = "Checkout did not load";
      if (payNote) payNote.textContent = "Refresh the page and try again. Your card has not been charged.";
    });
})();
