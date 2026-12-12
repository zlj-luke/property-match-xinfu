-- ============================================================
-- 忻府区房源适配字段迁移
-- 已执行过旧版 schema.sql 的数据库，请再执行本文件（可重复执行）
-- ============================================================

-- 房源新增字段
alter table public.properties add column if not exists housing_type   text;
alter table public.properties add column if not exists elevator       text;
alter table public.properties add column if not exists floor          integer;
alter table public.properties add column if not exists total_floors   integer;
alter table public.properties add column if not exists is_top_floor   boolean default false;
alter table public.properties add column if not exists is_first_floor boolean default false;

-- 客户新增字段
alter table public.clients add column if not exists housing_preference  text default '不限';
alter table public.clients add column if not exists elevator_preference text default '不限';
alter table public.clients add column if not exists floor_min           integer;
alter table public.clients add column if not exists floor_max           integer;
alter table public.clients add column if not exists accept_top_floor    boolean;
alter table public.clients add column if not exists accept_first_floor  boolean;

-- 默认值改为忻州 / 忻府区（已有数据不改动）
alter table public.properties alter column city set default '忻州';
alter table public.properties alter column district set default '忻府区';

-- 索引：楼层与电梯筛选
create index if not exists idx_properties_floor    on public.properties(floor);
create index if not exists idx_properties_elevator on public.properties(elevator);

-- 完成
