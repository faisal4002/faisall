-- KOPI NUSANTARA — jalankan di Supabase > SQL Editor
create extension if not exists pgcrypto;

create table user_profiles (id uuid primary key references auth.users on delete cascade, role text not null default 'customer', full_name text, created_at timestamptz default now());
create table products (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, category text not null, description text, image_url text, gallery text[] default '{}', rating numeric(2,1) default 4.5, sold_count int default 0, is_active boolean default true, created_at timestamptz default now());
create table product_variants (id uuid primary key default gen_random_uuid(), product_id uuid references products on delete cascade, weight_label text not null, price int not null check (price>=0), stock int not null default 0 check (stock>=0), unique(product_id, weight_label));
create table customers (id uuid primary key default gen_random_uuid(), name text not null, email text not null, whatsapp text not null, created_at timestamptz default now());
create table orders (id uuid primary key default gen_random_uuid(), order_number text unique not null, access_token uuid not null default gen_random_uuid(), customer_id uuid references customers, status text not null default 'pending' check (status in ('pending','paid','shipped','completed','cancelled','refunded')),
  subtotal int not null, shipping_cost int not null, total int not null, currency text default 'IDR', shipping_method text, address text, city text, postal_code text, created_at timestamptz default now());
create table order_items (id uuid primary key default gen_random_uuid(), order_id uuid references orders on delete cascade, product_id uuid references products, variant_id uuid references product_variants, item_name text, item_category text, item_variant text, price int, quantity int check (quantity>0));
create table payments (id uuid primary key default gen_random_uuid(), order_id uuid unique references orders on delete cascade, method text not null, amount int not null, status text not null default 'pending' check (status in ('pending','verified','failed','refunded')), verified_at timestamptz);
create table inquiries (id uuid primary key default gen_random_uuid(), name text, email text, message text, created_at timestamptz default now());

create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from user_profiles where id=auth.uid() and role='admin') $$;

-- RLS
alter table user_profiles enable row level security; alter table products enable row level security; alter table product_variants enable row level security;
alter table customers enable row level security; alter table orders enable row level security; alter table order_items enable row level security;
alter table payments enable row level security; alter table inquiries enable row level security;
create policy "produk publik" on products for select using (is_active or is_admin());
create policy "varian publik" on product_variants for select using (true);
create policy "admin produk" on products for all using (is_admin()) with check (is_admin());
create policy "admin varian" on product_variants for all using (is_admin()) with check (is_admin());
create policy "admin customers" on customers for all using (is_admin()) with check (is_admin());
create policy "admin orders" on orders for all using (is_admin()) with check (is_admin());
create policy "admin items" on order_items for all using (is_admin()) with check (is_admin());
create policy "admin payments" on payments for all using (is_admin()) with check (is_admin());
create policy "profil sendiri" on user_profiles for select using (id=auth.uid() or is_admin());
create policy "kirim inquiry" on inquiries for insert with check (true);
create policy "admin inquiry" on inquiries for select using (is_admin());
-- Pembeli anonim TIDAK punya akses langsung ke orders/customers; hanya lewat fungsi di bawah.

-- Buat pesanan: harga dihitung ulang di server (klien tidak bisa memanipulasi harga)
create or replace function create_order(p_name text, p_email text, p_wa text, p_address text, p_city text, p_postal text, p_shipping text, p_payment text, p_items jsonb)
returns json language plpgsql security definer set search_path=public as $$
declare v_cust uuid; v_order orders; v_sub int:=0; v_ship int; r record; v record; v_num text;
begin
  v_ship := case p_shipping when 'JNE' then 15000 when 'J&T' then 18000 when 'SiCepat' then 16000 else null end;
  if v_ship is null then raise exception 'Jasa pengiriman tidak valid'; end if;
  if p_payment not in ('transfer_bank','qris') then raise exception 'Metode pembayaran tidak valid'; end if;
  for r in select (e->>'variant_id')::uuid vid, (e->>'qty')::int qty from jsonb_array_elements(p_items) e loop
    select pv.*, p.name pname, p.category into v from product_variants pv join products p on p.id=pv.product_id where pv.id=r.vid and p.is_active;
    if not found or r.qty<1 or v.stock<r.qty then raise exception 'Stok tidak cukup / produk tidak ditemukan'; end if;
    v_sub := v_sub + v.price*r.qty;
  end loop;
  if v_sub=0 then raise exception 'Keranjang kosong'; end if;
  insert into customers(name,email,whatsapp) values(p_name,p_email,p_wa) returning id into v_cust;
  v_num := 'KN-'||to_char(now(),'YYMMDD')||'-'||upper(substr(md5(random()::text),1,6));
  insert into orders(order_number,customer_id,subtotal,shipping_cost,total,shipping_method,address,city,postal_code)
    values(v_num,v_cust,v_sub,v_ship,v_sub+v_ship,p_shipping,p_address,p_city,p_postal) returning * into v_order;
  for r in select (e->>'variant_id')::uuid vid, (e->>'qty')::int qty from jsonb_array_elements(p_items) e loop
    select pv.*, p.name pname, p.category into v from product_variants pv join products p on p.id=pv.product_id where pv.id=r.vid;
    insert into order_items(order_id,product_id,variant_id,item_name,item_category,item_variant,price,quantity) values(v_order.id,v.product_id,v.id,v.pname,v.category,v.weight_label,v.price,r.qty);
  end loop;
  insert into payments(order_id,method,amount) values(v_order.id,p_payment,v_order.total);
  return json_build_object('order_number',v_order.order_number,'token',v_order.access_token);
end $$;

-- Ambil pesanan (hanya jika nomor + token cocok)
create or replace function get_order(p_number text, p_token uuid) returns json language sql security definer set search_path=public as $$
 select json_build_object('order_number',o.order_number,'status',o.status,'subtotal',o.subtotal,'shipping_cost',o.shipping_cost,'total',o.total,'currency',o.currency,'shipping_method',o.shipping_method,
  'payment_method',(select method from payments where order_id=o.id),'payment_status',(select status from payments where order_id=o.id),
  'items',(select coalesce(json_agg(json_build_object('item_id',variant_id,'item_name',item_name,'item_category',item_category,'item_variant',item_variant,'price',price,'quantity',quantity)),'[]') from order_items where order_id=o.id))
 from orders o where o.order_number=p_number and o.access_token=p_token $$;

-- Verifikasi pembayaran (admin). Idempoten: aman dipanggil berulang, stok hanya berkurang sekali.
create or replace function admin_mark_paid(p_number text) returns void language plpgsql security definer set search_path=public as $$
declare o orders; i record;
begin
  if not is_admin() then raise exception 'Akses ditolak'; end if;
  select * into o from orders where order_number=p_number for update;
  if o.status<>'pending' then return; end if;
  update orders set status='paid' where id=o.id;
  update payments set status='verified', verified_at=now() where order_id=o.id;
  for i in select * from order_items where order_id=o.id loop
    update product_variants set stock=greatest(stock-i.quantity,0) where id=i.variant_id;
    update products set sold_count=sold_count+i.quantity where id=i.product_id;
  end loop;
end $$;

grant execute on function create_order, get_order to anon, authenticated;
grant execute on function admin_mark_paid to authenticated;

-- Jadikan akun admin (setelah mendaftar lewat Authentication > Users):
-- insert into user_profiles(id,role) select id,'admin' from auth.users where email='EMAIL_ANDA';

-- Data contoh
insert into products(slug,name,category,description,image_url,rating,sold_count) values
('arabika-gayo','Arabika Gayo','Arabika','Kopi bubuk arabika dataran tinggi Gayo, Aceh. Aroma floral, acidity lembut, aftertaste manis.','https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=800',4.8,120),
('robusta-lampung','Robusta Lampung','Robusta','Robusta pekat dengan body tebal, cocok untuk kopi susu dan tubruk.','https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800',4.6,210),
('house-blend','House Blend Nusantara','Blend','Campuran arabika dan robusta, seimbang antara aroma dan kekuatan.','https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800',4.7,160);
insert into product_variants(product_id,weight_label,price,stock) select id,w.l,round(w.m*case slug when 'arabika-gayo' then 110000 when 'robusta-lampung' then 60000 else 85000 end/1000.0)*1000,50
from products, (values('100 gram',0.1),('200 gram',0.2),('250 gram',0.25),('500 gram',0.5),('1 kg',1.0)) w(l,m);
