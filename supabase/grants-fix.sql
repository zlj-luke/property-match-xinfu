-- 修复：anon / authenticated 角色缺少表读写权限
-- 在 Supabase SQL Editor 执行，可重复执行

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;

-- 图片存储桶需要 storage.objects 权限（已配置 RLS 策略时一并授权）
grant all on storage.objects to anon, authenticated;
grant all on storage.buckets to anon, authenticated;
