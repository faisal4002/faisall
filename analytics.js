// GA4 + consent. Tidak ada data pribadi (nama/email/WA/alamat) yang dikirim ke GA.
(function () {
  const C = window.APP_CONFIG, CUR = "IDR";
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  const valid = /^G-[A-Z0-9]{6,}$/.test(C.GA4_MEASUREMENT_ID) && C.GA4_MEASUREMENT_ID !== "G-XXXXXXXXXX";
  let loaded = false;
  gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });

  function load() {
    if (loaded) return; loaded = true;
    const s = document.createElement("script"); s.async = true;
    if (C.GTM_ID) {
      dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      s.src = "https://www.googletagmanager.com/gtm.js?id=" + C.GTM_ID;
    } else if (valid) {
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + C.GA4_MEASUREMENT_ID;
      gtag("js", new Date());
      gtag("config", C.GA4_MEASUREMENT_ID, { send_page_view: false, currency: CUR }); // page_view manual untuk SPA
    } else { console.warn("[GA4] Measurement ID belum diisi"); return; }
    document.head.appendChild(s);
  }
  function setConsent(ok) {
    localStorage.setItem("kn_consent", ok ? "granted" : "denied");
    if (ok) { gtag("consent", "update", { analytics_storage: "granted" }); load(); }
    const b = document.getElementById("consent"); if (b) b.remove();
  }
  function banner() {
    const d = document.createElement("div"); d.id = "consent";
    d.innerHTML = '<p>Kami memakai Google Analytics untuk memahami cara pengunjung memakai situs ini. Tidak ada data pribadi yang dikirim.</p><button id="c-no" class="btn ghost">Tolak</button><button id="c-ok" class="btn">Izinkan</button>';
    document.body.appendChild(d);
    d.querySelector("#c-ok").onclick = () => setConsent(true);
    d.querySelector("#c-no").onclick = () => setConsent(false);
  }
  window.addEventListener("DOMContentLoaded", () => {
    const c = localStorage.getItem("kn_consent");
    if (c === "granted") setConsent(true); else if (!c) banner();
  });

  const item = (i, idx) => ({ item_id: String(i.item_id || i.variant_id), item_name: i.item_name || i.name, item_category: i.item_category || i.category, item_variant: i.item_variant || i.variant, price: Number(i.price), quantity: i.quantity || i.qty || 1, ...(idx !== undefined ? { index: idx } : {}) });
  const send = (name, p) => { if (C.GTM_ID) { dataLayer.push({ ecommerce: null }); dataLayer.push({ event: name, ...(p.items ? { ecommerce: p } : p) }); } else gtag("event", name, p); };
  const sum = (items) => items.reduce((a, i) => a + i.price * i.quantity, 0);
  const lastKey = {};
  const once = (k, v) => (lastKey[k] === v ? false : (lastKey[k] = v, true)); // cegah event ganda saat render ulang

  window.GA = {
    pageView(path, title) { if (once("pv", path)) send("page_view", { page_location: location.href, page_path: path, page_title: title || document.title }); },
    viewItemList(id, name, items) { if (items.length && once("vil", id + items.map(i => i.item_id || i.variant_id).join())) send("view_item_list", { item_list_id: id, item_list_name: name, items: items.map(item) }); },
    selectItem(id, name, i) { send("select_item", { item_list_id: id, item_list_name: name, items: [item(i)] }); },
    viewItem(i) { if (once("vi", i.item_id)) send("view_item", { currency: CUR, value: i.price, items: [item(i)] }); },
    search(term) { if (term && once("s", term)) send("search", { search_term: term }); },
    addToCart(i) { const x = item(i); send("add_to_cart", { currency: CUR, value: x.price * x.quantity, items: [x] }); },
    removeFromCart(i) { const x = item(i); send("remove_from_cart", { currency: CUR, value: x.price * x.quantity, items: [x] }); },
    viewCart(items) { if (once("vc", JSON.stringify(items.map(i => [i.variant_id, i.qty])))) { const x = items.map(item); send("view_cart", { currency: CUR, value: sum(x), items: x }); } },
    beginCheckout(items) { if (once("bc", JSON.stringify(items.map(i => [i.variant_id, i.qty])))) { const x = items.map(item); send("begin_checkout", { currency: CUR, value: sum(x), items: x }); } },
    addShippingInfo(items, tier) { const x = items.map(item); send("add_shipping_info", { currency: CUR, value: sum(x), shipping_tier: tier, items: x }); },
    addPaymentInfo(items, type) { const x = items.map(item); send("add_payment_info", { currency: CUR, value: sum(x), payment_type: type, items: x }); },
    // purchase: dipanggil HANYA saat status pesanan 'paid' (terverifikasi), sekali per transaction_id
    purchase(o) {
      const k = "kn_purchase_" + o.order_number; if (localStorage.getItem(k)) return false;
      const x = o.items.map(item);
      send("purchase", { transaction_id: o.order_number, currency: CUR, value: o.total, shipping: o.shipping_cost, tax: 0, items: x });
      localStorage.setItem(k, "1"); return true;
    },
    refund(o) { send("refund", { transaction_id: o.order_number, currency: CUR, value: o.total }); },
    generateLead() { send("generate_lead", { currency: CUR, value: 0 }); },
    contact(method) { send("contact", { method: method || "whatsapp" }); },
    login() { send("login", { method: "email" }); },
    signUp() { send("sign_up", { method: "email" }); }
  };
})();
