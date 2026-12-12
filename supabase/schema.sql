-- ============================================================
-- 房源智配系统 · Supabase 数据库结构
-- 使用方法：Supabase 控制台 → SQL Editor → 粘贴全文 → Run
-- 可重复执行（使用 IF NOT EXISTS / DROP POLICY IF EXISTS）
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- 1. 房源表 ----------
create table if not exists public.properties (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique,                 -- 房源编号
  title                 text not null,
  city                  text default '忻州',
  district              text default '忻府区',                 -- 所在区域
  address               text,                                 -- 详细地址
  area                  numeric(10,2),                        -- 建筑面积 ㎡
  layout                text,                                 -- 户型，如 三居室
  total_price           numeric(12,2),                        -- 总价（万元）
  school_district       text,                                 -- 所属学区
  school_name           text,                                 -- 对应学校
  district_source       text,                                 -- 学区信息来源
  district_updated_at   date,                                 -- 学区信息更新时间
  housing_type          text,                                 -- 改善性住房 / 学区房 / 普通住宅
  elevator              text,                                 -- 电梯 / 步梯
  floor                 integer,                              -- 所在层数
  total_floors          integer,                              -- 总层数
  is_top_floor          boolean default false,                -- 是否顶层
  is_first_floor        boolean default false,                -- 是否一层
  payment_methods       text[] default '{}',                  -- 可接受付款方式：全款 / 贷款
  payment_confirmed     boolean default false,                -- 付款方式是否已确认
  status                text not null default '在售',         -- 在售 / 已成交 / 暂停售卖
  features              text[] default '{}',                  -- 房源特色
  tags                  text[] default '{}',                  -- 结构化标签 + 自定义标签
  notes                 text,
  image_url             text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ---------- 2. 客户表 ----------
create table if not exists public.clients (
  id                       uuid primary key default gen_random_uuid(),
  code                     text not null unique,              -- 客户编号
  name                     text not null,
  phone                    text,
  budget_min               numeric(12,2),                     -- 最低预算（万元）
  budget_max               numeric(12,2),                     -- 最高预算（万元）
  area_min                 numeric(10,2),                     -- 最小面积 ㎡
  area_max                 numeric(10,2),                     -- 最大面积 ㎡
  intent_districts         text[] default '{}',               -- 意向区域（多选）
  intent_school_districts  text[] default '{}',               -- 意向学区（多选）
  intent_schools           text[] default '{}',               -- 意向学校
  accept_other_districts   boolean default false,             -- 是否接受其他学区/区域
  housing_preference       text default '不限',               -- 改善性住房 / 学区房 / 不限
  elevator_preference      text default '不限',               -- 电梯 / 步梯 / 不限
  floor_min                integer,                           -- 意向最低层数
  floor_max                integer,                           -- 意向最高层数
  accept_top_floor         boolean,                           -- 是否接受顶层
  accept_first_floor       boolean,                           -- 是否接受一层
  payment_preference       text default '尚未确定',           -- 全款 / 贷款 / 均可 / 尚未确定
  layout_preference        text[] default '{}',               -- 户型需求
  purchase_timing          text,                              -- 购房时间
  feature_preferences      text[] default '{}',               -- 房屋特色偏好
  tags                     text[] default '{}',               -- 需求标签
  notes                    text,
  status                   text not null default '待跟进',    -- 待跟进 / 跟进中 / 已成交 / 暂缓
  last_follow_up_at        timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- ---------- 3. 房源标签定义表 ----------
create table if not exists public.property_tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  color       text default '#2563eb',
  created_at  timestamptz not null default now()
);

-- ---------- 4. 客户标签定义表 ----------
create table if not exists public.client_tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  color       text default '#0d9488',
  created_at  timestamptz not null default now()
);

-- ---------- 5. 匹配记录表 ----------
create table if not exists public.matching_records (
  id              uuid primary key default gen_random_uuid(),
  direction       text not null,                  -- client_to_property / property_to_client
  client_id       uuid,
  property_id     uuid,
  client_name     text,                           -- 快照，删除原始记录后仍可追溯
  property_title  text,
  score           integer not null default 0,
  level           text,                           -- 高度匹配 / 较高匹配 / 可考虑 / 不符合核心条件
  reasons         jsonb default '[]'::jsonb,
  mismatches      jsonb default '[]'::jsonb,
  pending         jsonb default '[]'::jsonb,
  created_at      timestamptz not null default now()
);

-- ---------- 6. 客户跟进记录表 ----------
create table if not exists public.follow_up_records (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null,
  content      text not null,
  created_at   timestamptz not null default now()
);

-- ---------- 索引 ----------
create index if not exists idx_properties_created  on public.properties(created_at desc);
create index if not exists idx_properties_status   on public.properties(status);
create index if not exists idx_properties_tags     on public.properties using gin(tags);
create index if not exists idx_clients_created     on public.clients(created_at desc);
create index if not exists idx_clients_status      on public.clients(status);
create index if not exists idx_clients_tags        on public.clients using gin(tags);
create index if not exists idx_match_created       on public.matching_records(created_at desc);
create index if not exists idx_follow_client       on public.follow_up_records(client_id, created_at desc);

-- ---------- 自动更新 updated_at ----------
create or replace function public.touch_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_properties_touch on public.properties;
create trigger trg_properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_clients_touch on public.clients;
create trigger trg_clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();

-- ---------- 图片存储桶 ----------
insert into storage.buckets (id, name, public)
values ('property-images', 'property-images', true)
on conflict (id) do nothing;

-- ---------- 行级安全策略 ----------
-- 说明：当前为内部工具，采用「持有 anon key 即可读写」的宽松策略，便于直接上线使用。
-- 如果需要多用户权限，可改为 auth.uid() 判断并开启邮箱登录。
alter table public.properties        enable row level security;
alter table public.clients           enable row level security;
alter table public.property_tags     enable row level security;
alter table public.client_tags       enable row level security;
alter table public.matching_records  enable row level security;
alter table public.follow_up_records enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'properties','clients','property_tags','client_tags','matching_records','follow_up_records'
  ] loop
    execute format('drop policy if exists "%1$s_anon_all" on public.%1$s', t);
    execute format('create policy "%1$s_anon_all" on public.%1$s for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

drop policy if exists "property_images_anon_read" on storage.objects;
create policy "property_images_anon_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'property-images');

drop policy if exists "property_images_anon_write" on storage.objects;
create policy "property_images_anon_write" on storage.objects for all to anon, authenticated
  using (bucket_id = 'property-images') with check (bucket_id = 'property-images');

-- ---------- 完成 ----------
-- 建议：如需基础访问控制，可在「系统设置」中开启应用内访问口令。
