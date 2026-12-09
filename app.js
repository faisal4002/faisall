const C = window.APP_CONFIG, $ = (s, r = document) => r.querySelector(s);
const db = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
const rp = n => "Rp" + Number(n).toLocaleString("id-ID");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const app = $("#app");
let cart = JSON.parse(localStorage.getItem("kn_cart") || "[]"), products = [];
const saveCart = () => { localStorage.setItem("kn_cart", JSON.stringify(cart)); $("#cc").textContent = cart.reduce((a, i) => a + i.qty, 0); };
const wa = t => `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(t)}`;
$("#f-wa").href = wa("Halo Kopi Nusantara"); $("#f-em").href = "mailto:" + C.EMAIL;
$("#f-wa").onclick = () => GA.contact("whatsapp");

async function loadProducts() {
  if (products.length) return;
  const { data, error } = await db.from("products").select("*, product_variants(*)").eq("is_active", true);
  if (error) { app.innerHTML = `<div class="wrap err">Gagal memuat produk: ${esc(error.message)}</div>`; throw error; }
  products = data.map(p => ({ ...p, variants: p.product_variants.sort((a, b) => a.price - b.price) }));
}
const minPrice = p => Math.min(...p.variants.map(v => v.price));
const gaItem = (p, v, qty = 1) => ({ item_id: v ? v.id : p.id, item_name: p.name, item_category: p.category, item_variant: v?.weight_label, price: v ? v.price : minPrice(p), quantity: qty });
const cartItems = () => cart.map(i => ({ variant_id: i.variant_id, item_name: i.name, item_category: i.category, item_variant: i.variant, price: i.price, qty: i.qty, image: i.image }));
const shipCost = () => cart.length ? Math.min(...Object.values(C.SHIPPING)) : 0;

function card(p, listId, listName) {
  return `<article class="card"><img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy"><div class="b">
  <span class="meta">${esc(p.category)} · ★ ${p.rating} · ${p.sold_count} terjual</span><h3>${esc(p.name)}</h3>
  <p>${esc((p.description || "").slice(0, 90))}…</p><span class="price">Mulai ${rp(minPrice(p))}</span>
  <span class="meta">Stok ${p.variants.reduce((a, v) => a + v.stock, 0)} · ${p.variants.map(v => v.weight_label).join(", ")}</span>
  <div class="acts"><a class="btn sm ghost" style="color:var(--espresso)" href="#/produk/${p.slug}" data-sel="${p.id}" data-list="${listId}|${listName}">Lihat Detail</a>
  <button class="btn sm" data-quick="${p.id}">Tambahkan ke Keranjang</button></div></div></article>`;
}
function bindCards(root) {
  root.querySelectorAll("[data-sel]").forEach(a => a.addEventListener("click", () => { const p = products.find(x => x.id === a.dataset.sel), [id, n] = a.dataset.list.split("|"); GA.selectItem(id, n, gaItem(p)); }));
  root.querySelectorAll("[data-quick]").forEach(b => b.addEventListener("click", () => { const p = products.find(x => x.id === b.dataset.quick); addToCart(p, p.variants[0], 1); b.textContent = "Ditambahkan"; }));
}
function addToCart(p, v, qty) {
  if (v.stock < 1) return alert("Stok habis");
  const ex = cart.find(i => i.variant_id === v.id);
  if (ex) ex.qty = Math.min(ex.qty + qty, v.stock);
  else cart.push({ variant_id: v.id, name: p.name, category: p.category, variant: v.weight_label, price: v.price, qty, image: p.image_url, slug: p.slug });
  saveCart(); GA.addToCart(gaItem(p, v, qty));
}

const pages = {
  async home() {
    await loadProducts();
    const feat = [...products].sort((a, b) => b.sold_count - a.sold_count).slice(0, 3), cats = [...new Set(products.map(p => p.category))];
    app.innerHTML = `<section class="hero"><div><h1>Kopi bubuk dari kebun Nusantara, digiling segar.</h1><p>Arabika, Robusta, dan Blend pilihan. Dipanggang dalam batch kecil dan dikirim ke seluruh Indonesia.</p>
    <a class="btn" href="#/produk">Shop Now</a> <a class="btn ghost" href="#/produk">Lihat Produk</a></div><img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1000" alt="Secangkir kopi hangat"></section>
    <div class="wrap"><h2>Produk unggulan</h2><div class="grid" id="feat">${feat.map(p => card(p, "featured", "Produk Unggulan")).join("")}</div>
    <h2 style="margin-top:3rem">Kategori</h2><div class="tools">${cats.map(c => `<a class="btn ghost" style="color:var(--espresso)" href="#/produk?cat=${encodeURIComponent(c)}">${esc(c)}</a>`).join("")}</div>
    <h2>Kenapa Kopi Nusantara</h2><div class="cols"><div><h3>Biji pilihan</h3><p>Langsung dari petani di Aceh, Lampung, dan Jawa.</p></div><div><h3>Digiling saat dipesan</h3><p>Aroma tetap terjaga sampai ke cangkir Anda.</p></div><div><h3>Kirim cepat</h3><p>Pilihan JNE, J&T, dan SiCepat.</p></div></div>
    <h2 style="margin-top:3rem">Kata pelanggan</h2><div class="cols"><blockquote>Aromanya wangi sekali, rasa Gayo-nya bersih. — Rina, Bandung</blockquote><blockquote>Robusta-nya mantap untuk kopi susu. — Dimas, Jakarta</blockquote><blockquote>Pengiriman cepat, kemasan rapi. — Sari, Surabaya</blockquote></div></div>`;
    bindCards(app); GA.viewItemList("featured", "Produk Unggulan", feat.map(p => gaItem(p)));
  },
  async produk(q) {
    await loadProducts();
    const cats = [...new Set(products.map(p => p.category))];
    app.innerHTML = `<div class="wrap"><h1>Produk</h1><div class="tools"><input id="q" type="search" placeholder="Cari kopi…" aria-label="Cari">
    <select id="cat"><option value="">Semua kategori</option>${cats.map(c => `<option ${q.get("cat") === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <select id="pr"><option value="">Semua harga</option><option value="100000">≤ Rp100.000</option><option value="200000">≤ Rp200.000</option><option value="999999999">&gt; Rp200.000</option></select>
    <select id="so"><option value="best">Terlaris</option><option value="asc">Termurah</option><option value="desc">Termahal</option></select></div><div class="grid" id="list"></div></div>`;
    const render = () => {
      const t = $("#q").value.trim().toLowerCase(), c = $("#cat").value, pr = $("#pr").value, so = $("#so").value;
      let l = products.filter(p => (!t || (p.name + p.description + p.category).toLowerCase().includes(t)) && (!c || p.category === c) &&
        (!pr || (pr === "999999999" ? minPrice(p) > 200000 : minPrice(p) <= +pr)));
      l.sort((a, b) => so === "asc" ? minPrice(a) - minPrice(b) : so === "desc" ? minPrice(b) - minPrice(a) : b.sold_count - a.sold_count);
      $("#list").innerHTML = l.length ? l.map(p => card(p, "catalog", "Katalog Produk")).join("") : `<p class="empty">Tidak ada produk yang cocok. Ubah kata kunci atau filter.</p>`;
      bindCards($("#list")); GA.viewItemList("catalog", "Katalog Produk", l.map(p => gaItem(p)));
    };
    ["cat", "pr", "so"].forEach(i => $("#" + i).onchange = render);
    $("#q").oninput = render; $("#q").onchange = () => GA.search($("#q").value.trim()); // search dikirim saat pengguna selesai mengetik
    $("#q").addEventListener("keydown", e => e.key === "Enter" && GA.search($("#q").value.trim()));
    render();
  },
  async detail(slug) {
    await loadProducts();
    const p = products.find(x => x.slug === slug); if (!p) return (app.innerHTML = `<div class="wrap empty">Produk tidak ditemukan. <a href="#/produk">Lihat semua produk</a></div>`);
    const imgs = [p.image_url, ...(p.gallery || [])];
    app.innerHTML = `<div class="wrap detail"><div><img id="big" src="${esc(imgs[0])}" alt="${esc(p.name)}"><div class="thumbs">${imgs.map((s, i) => `<img src="${esc(s)}" alt="Foto ${i + 1}" class="${i ? "" : "on"}">`).join("")}</div></div>
    <div><span class="meta">${esc(p.category)} · ★ ${p.rating}</span><h1>${esc(p.name)}</h1><p class="price" id="pp" style="font-size:1.5rem"></p><p>${esc(p.description)}</p>
    <div class="opts" role="radiogroup" aria-label="Berat">${p.variants.map((v, i) => `<label><input type="radio" name="v" value="${v.id}" ${i === 0 ? "checked" : ""} ${v.stock < 1 ? "disabled" : ""}>${v.weight_label}</label>`).join("")}</div>
    <p class="meta" id="st"></p><label>Jumlah <input id="qty" type="number" min="1" value="1" style="width:90px"></label><p style="display:flex;gap:.6rem;flex-wrap:wrap"><button class="btn" id="add">Add to Cart</button><button class="btn ghost" style="color:var(--espresso)" id="buy">Buy Now</button></p></div></div>
    <div class="wrap"><h2>Produk terkait</h2><div class="grid" id="rel">${products.filter(x => x.id !== p.id).slice(0, 3).map(x => card(x, "related", "Produk Terkait")).join("")}</div></div>`;
    const cur = () => p.variants.find(v => v.id === $("input[name=v]:checked").value);
    const upd = () => { const v = cur(); $("#pp").textContent = rp(v.price); $("#st").textContent = `Stok tersedia: ${v.stock}`; $("#qty").max = v.stock; };
    app.querySelectorAll("input[name=v]").forEach(r => r.onchange = upd); upd();
    app.querySelectorAll(".thumbs img").forEach(t => t.onclick = () => { $("#big").src = t.src; app.querySelectorAll(".thumbs img").forEach(x => x.classList.remove("on")); t.classList.add("on"); });
    const qty = () => Math.max(1, Math.min(+$("#qty").value || 1, cur().stock));
    $("#add").onclick = () => { addToCart(p, cur(), qty()); $("#add").textContent = "Ditambahkan ✓"; };
    $("#buy").onclick = () => { addToCart(p, cur(), qty()); location.hash = "#/checkout"; };
    bindCards($("#rel")); GA.viewItem(gaItem(p, p.variants[0]));
  },
  keranjang() {
    if (!cart.length) return (app.innerHTML = `<div class="wrap empty"><h2>Keranjang masih kosong</h2><a class="btn" href="#/produk">Pilih kopi</a></div>`);
    const sub = cart.reduce((a, i) => a + i.price * i.qty, 0);
    app.innerHTML = `<div class="wrap"><h1>Keranjang</h1>${cart.map((i, n) => `<div class="row"><img src="${esc(i.image)}" alt=""><div class="g"><strong>${esc(i.name)}</strong><br><span class="meta">${esc(i.variant)} · ${rp(i.price)}</span></div>
    <input type="number" min="1" value="${i.qty}" data-q="${n}" aria-label="Jumlah"><strong>${rp(i.price * i.qty)}</strong><button class="btn sm ghost" style="color:var(--bad)" data-d="${n}">Hapus</button></div>`).join("")}
    <div class="sum"><div><span>Subtotal</span><span>${rp(sub)}</span></div><div><span>Ongkir (mulai dari)</span><span>${rp(shipCost())}</span></div><div class="t"><span>Total</span><span>${rp(sub + shipCost())}</span></div></div>
    <p><a class="btn" href="#/checkout">Lanjutkan checkout</a></p></div>`;
    app.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { const [i] = cart.splice(+b.dataset.d, 1); saveCart(); GA.removeFromCart(gaItem({ id: i.variant_id, name: i.name, category: i.category }, { id: i.variant_id, weight_label: i.variant, price: i.price }, i.qty)); route(); });
    app.querySelectorAll("[data-q]").forEach(i => i.onchange = () => { cart[+i.dataset.q].qty = Math.max(1, +i.value || 1); saveCart(); route(); });
    GA.viewCart(cartItems());
  },
  checkout() {
    if (!cart.length) return (location.hash = "#/keranjang");
    const sub = cart.reduce((a, i) => a + i.price * i.qty, 0);
    app.innerHTML = `<div class="wrap"><h1>Checkout</h1><form id="f" class="co"><div class="form">
    <label>Nama<input name="name" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>Nomor WhatsApp<input name="wa" type="tel" required pattern="[0-9+]{9,15}" autocomplete="tel"></label><label>Kota<input name="city" required></label>
    <label class="full">Alamat pengiriman<textarea name="address" rows="3" required></textarea></label><label>Kode pos<input name="postal" required pattern="[0-9]{5}"></label>
    <label>Jasa pengiriman<select name="ship" required><option value="">Pilih…</option>${Object.entries(C.SHIPPING).map(([k, v]) => `<option value="${k}">${k} — ${rp(v)}</option>`).join("")}</select></label>
    <label class="full">Metode pembayaran<select name="pay" required><option value="">Pilih…</option>${Object.entries(C.PAYMENT).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
    <p class="err full" id="e" role="alert"></p></div>
    <aside class="sum"><h3>Ringkasan</h3>${cart.map(i => `<div><span>${esc(i.name)} ${esc(i.variant)} ×${i.qty}</span><span>${rp(i.price * i.qty)}</span></div>`).join("")}<hr><div><span>Subtotal</span><span>${rp(sub)}</span></div><div><span>Ongkir</span><span id="sh">–</span></div><div class="t"><span>Total</span><span id="tt">${rp(sub)}</span></div><p><button class="btn" id="go">Buat pesanan</button></p>
    <small>Pesanan baru berstatus menunggu pembayaran sampai kami memverifikasi pembayaran Anda.</small></aside></form></div>`;
    const f = $("#f"); GA.beginCheckout(cartItems());
    f.ship.onchange = () => { const c = C.SHIPPING[f.ship.value]; if (!c) return; $("#sh").textContent = rp(c); $("#tt").textContent = rp(sub + c); GA.addShippingInfo(cartItems(), f.ship.value); };
    f.pay.onchange = () => f.pay.value && GA.addPaymentInfo(cartItems(), f.pay.value);
    f.onsubmit = async e => {
      e.preventDefault(); $("#go").disabled = true; $("#e").textContent = "";
      const { data, error } = await db.rpc("create_order", { p_name: f.name.value, p_email: f.email.value, p_wa: f.wa.value, p_address: f.address.value, p_city: f.city.value, p_postal: f.postal.value, p_shipping: f.ship.value, p_payment: f.pay.value, p_items: cart.map(i => ({ variant_id: i.variant_id, qty: i.qty })) });
      if (error) { $("#e").textContent = "Pesanan gagal: " + error.message; $("#go").disabled = false; return; }
      cart = []; saveCart(); location.hash = `#/pesanan/${data.order_number}/${data.token}`;
    };
  },
  async pesanan(num, token) {
    app.innerHTML = `<div class="wrap">Memuat pesanan…</div>`;
    const { data: o, error } = await db.rpc("get_order", { p_number: num, p_token: token });
    if (error || !o) return (app.innerHTML = `<div class="wrap empty err">Pesanan tidak ditemukan. Periksa tautan konfirmasi Anda.</div>`);
    const paid = ["paid", "shipped", "completed"].includes(o.status), pay = C.PAYMENT[o.payment_method] || {};
    app.innerHTML = `<div class="wrap"><h1>Pesanan ${esc(o.order_number)}</h1><p>Status: <span class="badge ${paid ? "paid" : ""}">${paid ? "Pembayaran terverifikasi" : "Menunggu pembayaran"}</span></p>
    ${paid ? "<p>Terima kasih! Pesanan Anda sedang diproses.</p>" : `<div class="sum"><strong>Selesaikan pembayaran ${rp(o.total)}</strong><p>${esc(pay.label)}: ${esc(pay.info)}</p><p>Setelah transfer, kirim bukti ke WhatsApp. Status berubah setelah kami memverifikasi.</p>
    <a class="btn" id="cw" target="_blank" rel="noopener" href="${wa("Konfirmasi pembayaran pesanan " + o.order_number)}">Kirim bukti via WhatsApp</a> <button class="btn ghost" style="color:var(--espresso)" id="rf">Cek status</button></div>`}
    <div class="sum">${o.items.map(i => `<div><span>${esc(i.item_name)} ${esc(i.item_variant)} ×${i.quantity}</span><span>${rp(i.price * i.quantity)}</span></div>`).join("")}<div><span>Ongkir (${esc(o.shipping_method)})</span><span>${rp(o.shipping_cost)}</span></div><div class="t"><span>Total</span><span>${rp(o.total)}</span></div><div><span>Metode</span><span>${esc(pay.label)}</span></div></div></div>`;
    if ($("#cw")) $("#cw").onclick = () => GA.contact("whatsapp");
    if ($("#rf")) $("#rf").onclick = () => route();
    if (o.status === "paid" || o.status === "shipped" || o.status === "completed") GA.purchase(o); // hanya untuk pesanan terverifikasi
  },
  tentang() { app.innerHTML = `<div class="wrap" style="max-width:760px"><h1>Tentang kami</h1><p>Kopi Nusantara berawal dari keinginan membawa kopi terbaik petani lokal ke dapur Anda. Kami bekerja langsung dengan petani di Gayo, Lampung, dan Jawa.</p><h2>Proses</h2><p>Biji dipetik merah, diproses, dipanggang dalam batch kecil, lalu digiling saat pesanan masuk.</p><h2>Komitmen</h2><p>Rasa konsisten, harga adil, dan layanan yang menjawab. Ada masalah dengan pesanan? Hubungi kami lewat WhatsApp.</p></div>`; },
  kontak() {
    app.innerHTML = `<div class="wrap" style="max-width:700px"><h1>Kontak</h1><p><a href="${wa("Halo Kopi Nusantara")}" target="_blank" rel="noopener" id="kw">WhatsApp</a> · <a href="mailto:${esc(C.EMAIL)}">${esc(C.EMAIL)}</a></p>
    <form id="cf" class="form"><label>Nama<input name="n" required></label><label>Email<input name="e" type="email" required></label><label class="full">Pertanyaan<textarea name="m" rows="4" required></textarea></label><p class="full"><button class="btn">Kirim pertanyaan</button></p><p class="full" id="cm" role="status"></p></form></div>`;
    $("#kw").onclick = () => GA.contact("whatsapp");
    $("#cf").onsubmit = async e => { e.preventDefault(); const f = e.target; const { error } = await db.from("inquiries").insert({ name: f.n.value, email: f.e.value, message: f.m.value });
      if (error) return ($("#cm").textContent = "Gagal mengirim: " + error.message); GA.generateLead(); f.reset(); $("#cm").textContent = "Pertanyaan terkirim. Kami akan membalas lewat email."; };
  }
};

function route() {
  const [path, qs] = (location.hash.slice(1) || "/").split("?"), q = new URLSearchParams(qs || ""), s = path.split("/").filter(Boolean);
  const titles = { "": "Beranda", produk: "Produk", keranjang: "Keranjang", checkout: "Checkout", pesanan: "Konfirmasi Pesanan", tentang: "Tentang", kontak: "Kontak" };
  let r;
  if (!s.length) r = pages.home(); else if (s[0] === "produk" && s[1]) r = pages.detail(s[1]); else if (pages[s[0]]) r = pages[s[0]](s[0] === "pesanan" ? s[1] : q, s[2]); else r = pages.home();
  Promise.resolve(r).then(() => { document.title = (titles[s[0] || ""] || "Kopi Nusantara") + " — Kopi Nusantara"; GA.pageView(s[0] === "pesanan" ? "/pesanan" : "/" + s.join("/"), document.title); }); // token pesanan tidak dikirim ke GA
}
window.addEventListener("hashchange", () => { route(); scrollTo(0, 0); app.focus(); });
saveCart(); route();
