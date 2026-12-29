-- Friends Bakery Sales Analytics: Supabase PostgreSQL schema (27 tables)
-- Supabase Dashboard > SQL Editor > paste > Run. Then enable RLS policies before production use.
create extension if not exists pgcrypto;
create table profiles(id uuid primary key,email text unique,full_name text,role text default 'owner',created_at timestamptz default now());
create table businesses(id uuid primary key default gen_random_uuid(),owner_id uuid references profiles(id),name text,type text,address text,phone text,gstin text,currency text default 'INR',timezone text default 'Asia/Kolkata',is_active boolean default true,created_at timestamptz default now());
create table branches(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id) on delete cascade,name text,address text,created_at timestamptz default now());
create table business_members(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),user_id uuid references profiles(id),branch_id uuid references branches(id),role text check(role in ('owner','staff','super_admin')),unique(business_id,user_id));
create table plans(id uuid primary key default gen_random_uuid(),name text,price numeric(12,2),branch_limit int,user_limit int,features jsonb);
insert into plans(name,price,branch_limit,user_limit) values('Basic',299,1,2),('Business',399,5,10),('Premium',599,20,50);
create table licenses(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),plan_id uuid references plans(id),status text default 'pending',starts_at timestamptz,expires_at timestamptz);
create table payment_submissions(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),plan_id uuid references plans(id),amount numeric(12,2),upi_ref text,screenshot_url text,status text default 'pending',verified_by uuid,created_at timestamptz default now());
create table product_categories(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),name text);
create table products(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),category_id uuid references product_categories(id),name text,sku text,barcode text,cost_price numeric(12,2),selling_price numeric(12,2),tax_rate numeric(5,2) default 0,stock numeric default 0,min_stock numeric default 0,unit text default 'pc',is_active boolean default true,unique(business_id,sku));
create table customers(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),customer_code text,name text,phone text,created_at timestamptz default now(),unique(business_id,customer_code));
create table sales(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),branch_id uuid references branches(id),customer_id uuid references customers(id),invoice_no text,sale_date timestamptz default now(),gross numeric(12,2),discount numeric(12,2) default 0,tax numeric(12,2) default 0,net numeric(12,2),payment_method text,status text default 'completed',idempotency_key text unique,created_by uuid);
create table sale_items(id uuid primary key default gen_random_uuid(),sale_id uuid references sales(id) on delete cascade,product_id uuid references products(id),qty numeric,unit_price numeric(12,2),unit_cost numeric(12,2));
create table sale_payments(id uuid primary key default gen_random_uuid(),sale_id uuid references sales(id),method text,amount numeric(12,2),reference text);
create table refunds(id uuid primary key default gen_random_uuid(),sale_id uuid references sales(id),amount numeric(12,2),reason text,created_at timestamptz default now());
create table expense_categories(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),name text);
create table expenses(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),branch_id uuid references branches(id),category text,amount numeric(12,2),expense_date date default current_date,note text);
create table inventory(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),branch_id uuid references branches(id),product_id uuid references products(id),qty numeric default 0,unique(branch_id,product_id));
create table stock_movements(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),product_id uuid references products(id),branch_id uuid references branches(id),change_qty numeric,reason text,created_at timestamptz default now());
create table imports(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),file_name text,status text,created_at timestamptz default now());
create table import_errors(id uuid primary key default gen_random_uuid(),import_id uuid references imports(id),row_no int,error text);
create table notifications(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),title text,body text,is_read boolean default false,created_at timestamptz default now());
create table support_tickets(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),subject text,message text,status text default 'open',created_at timestamptz default now());
create table offers(id uuid primary key default gen_random_uuid(),name text,discount_percent numeric,is_active boolean default true);
create table audit_logs(id uuid primary key default gen_random_uuid(),business_id uuid,user_id uuid,action text,details jsonb,created_at timestamptz default now());
create table business_settings(business_id uuid primary key references businesses(id),settings jsonb default '{}');
create table ai_conversations(id uuid primary key default gen_random_uuid(),business_id uuid references businesses(id),created_at timestamptz default now());
create table ai_messages(id uuid primary key default gen_random_uuid(),conversation_id uuid references ai_conversations(id),role text,content text,created_at timestamptz default now());
create index on sales(business_id,sale_date);
create index on products(business_id);
create index on customers(business_id);
-- PRODUCTION TODO: enable Row Level Security on every table and add policies
-- so each business only sees its own rows (check business_members). Never expose service_role key in frontend.
