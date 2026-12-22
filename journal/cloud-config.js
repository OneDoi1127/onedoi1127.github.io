/* ==========================================================================
 *  日长 · SOLARLOG — 云端配置（Supabase）
 *
 *  把下面两项换成你自己 Supabase 项目的值（Dashboard → Project Settings → API）：
 *    url     = Project URL，例如 https://abcdefghijklmn.supabase.co
 *    anonKey = anon / publishable key（设计上就是公开在前端的，不要填 service_role key！）
 *
 *  两项留空 = 纯本地演示模式：所有内容只保存在当前浏览器（localStorage）。
 *  这是普通脚本（不是打包进 app.js 的模块）：改完保存、刷新页面就生效，
 *  部署到 GitHub Pages 后也可以直接在网页上编辑这个文件并提交，自动重新上线。
 *  首次启用前，请先在 Supabase 的 SQL Editor 里执行一次 supabase/schema.sql。
 * ========================================================================== */

window.SOLARLOG_CLOUD = {
  url: 'https://gdgsgehqiwqkbcswnuvo.supabase.co',
  anonKey: 'sb_publishable_G-g79qahCprWve_hCVBgDA_L2cYZ8eG',
};
