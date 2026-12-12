# Xevon

Xevon is a Roblox executor with a one-time lifetime key. This repository holds the Xevon website: a static, black and yellow site with a lifetime-key page.

## Pages

- `index.html` - home, features, pricing and FAQ
- `buy.html` - lifetime key order page
- `404.html` - not-found page

## Run locally

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 3000
```

Then open http://localhost:3000. No build step is needed. The site uses plain HTML, CSS and JavaScript.

## Checkout

`buy-config.js` holds the SellAuth shop settings. The pay button stays off until `productId` is set.

## Notes

- Price: $14.99, one payment.
- Freedm and Discord links are closed until the communities open.
- The site is not affiliated with Roblox Corporation.
