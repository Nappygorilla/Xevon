// Xevon checkout settings.
//
// SellAuth setup (a storefront is optional):
// 1. Shop ID: SellAuth dashboard -> API.
// 2. Store URL: your SellAuth store address, for example "https://xevon.mysellauth.com".
// 3. Product ID: SellAuth dashboard -> Products -> your published lifetime key product.
// 4. Variant ID: optional. Leave it empty if the product has one choice.
//
// Until shopId, shopUrl and productId are all filled, the buy page shows
// "Checkout opens soon". That is on purpose. It never shows a pay button that cannot work.

window.XEVON_BUY = {
  sellAuth: {
    shopId: "287284",
    shopUrl: "https://xevon.mysellauth.com",
    productId: "",
    variantId: ""
  },

  // Optional: a hosted checkout page to use if the embed cannot load.
  // Example: "https://xevon.mysellauth.com/checkout-link?..."
  checkoutUrl: ""
};
