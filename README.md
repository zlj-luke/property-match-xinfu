# 房源智配系统

面向忻州市忻府区房产经纪业务的房源与客户匹配工具。支持房源/客户档案管理、中文描述自动提取需求、多维度智能匹配、标签管理、Excel/CSV 导入导出、跟进记录等。

## 本地开发

```bash
npm install
npm run dev
```

## 部署到 GitHub Pages

1. 仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。
2. 在 Settings → Secrets and variables → Actions 中添加仓库变量：
   - `VITE_SUPABASE_URL`：Supabase 项目 URL（可选，不填则使用浏览器本地存储）
   - `VITE_SUPABASE_ANON_KEY`：Supabase publishable key（可选）
   - `VITE_SUPABASE_BUCKET`：图片存储桶，默认 `property-images`（可选）
3. 首次在 Supabase SQL Editor 执行 `supabase/schema.sql`；已有数据库再执行 `supabase/migration-xinfu.sql`。
4. 把代码推送到 `main` 分支，GitHub Actions 自动构建并发布。

> 注意：数据库策略目前为宽松的 anon 读写，任何拿到网址的人都可以读写数据。正式对外使用前应先收紧权限或增加访问口令。

## 更新方法

修改代码后提交并推送：

```bash
git add .
git commit -m "描述本次修改"
git push origin main
```

GitHub Actions 会自动重新构建并更新线上页面，通常 1–2 分钟生效。
