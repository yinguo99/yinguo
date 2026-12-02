# Echoes · 项目交接笔记

> 给下一个会话看的。读完这份 + 看一遍 `assets/js/`，就能接着干。
> 最后更新：v2.13.1（2026-12-02）

## 这是什么

「Echoes」——一个纯静态的「字卡传讯」小站。用户发消息，TA 从本地字卡池里随机抽卡回复；
没有后端、没有 AI、不联网（除服务端静态资源和气泡库素材）。所有数据存浏览器 localStorage。

- 线上：https://yinguo99.github.io/yinguo/
- 仓库：https://github.com/yinguo99/yinguo （main 分支，GitHub Pages + Actions）
- 本地：`/Users/zhouya/Documents/deepseek-harness/default-workspace/zika`
- 技术：`index.html` + 经典 `<script>`（无构建、无模块），`assets/css/style.css` 单文件

## 怎么改 / 怎么发

- 没有构建步骤。改完 `git add -A && git commit && git push origin main` 触发 Actions 部署。
- 每次改版本号：`index.html` 里所有 `?v=`、`sw.js` 的 `CACHE`、设置-数据页的版本文字，一起 bump。
- 本地预览：`python3 -m http.server 8000`（工作区根目录），测试用 Playwright 无头 chromium。
- 部署凭证：SSH key 一直没被 GitHub 接受；目前用一枚 classic PAT（**不要写进仓库**）。SSH 通了就 revoke。
- push 需要：`git -c http.version=HTTP/1.1 -c http.extraHeader="AUTHORIZATION: basic <base64>"`，因为全局 insteadOf 走了 gh-proxy。

## 文件地图

- `index.html`：所有视图 + 弹层；开屏动画。
- `assets/css/style.css`：全部样式，按编号分段（40+ 段，后面的覆盖前面的）。
- `assets/js/`：
  - `store.js`：状态、localStorage（key `zika.state.v1`）、默认 config、抽卡、迁移 `_v`
  - `ui.js`：$ / $$ / el / 弹层 / toast / 图片压缩 / joinCards
  - `chat.js`：聊天渲染、抽卡回复、拼接、拍一拍、问卷、转账、长按菜单、已读
  - `library.js`：字卡库（字卡/表情/颜文字/表情包/状态、分组、导入）
  - `home.js`：主页时钟、关系卡、应用分页、壁纸/材质/字号应用
  - `settings.js`：设置分页、所有开关、备份恢复、气泡库
  - `letters.js` / `moments.js` / `calls.js` / `calendar.js` / `album.js` / `capsule.js` / `tools.js` / `app.js`
- `assets/bubbles.json`：气泡库数据（38 款，来自 milk 画廊，含作者名）
- `manifest.webmanifest`、`assets/icon.svg`、`sw.js`

## 已经定下来的设计决定（别随手改回去）

- 名字 **Echoes**，副标题 `words between us`；开屏 tagline「跨次元链接中」。
- 开屏约 2.4s + 退场；点任意处跳过。
- 材质只有 3 种：**纸张 / 磨砂 / 水玻璃**（原「玻璃」已并入水玻璃）。
  - 选哪种，整站（上下栏、卡片、气泡）都同一种；自定义气泡 CSS 优先，不被材质覆盖。
  - 输入框永远是白色（暗色主题除外）。
- 字号分两组：`fontChat`（默认 80%）、`fontUi`（默认 100%），根字号 + `--chat-fs`。
- 数字用系统无衬线（@font-face `EchoesDigits` 只覆盖 U+0030-0039），中文仍衬线。
- 我的气泡不再单独指定颜色，跟随材质；`body.has-custom-bubbles` 时不覆盖。
- 聊天时间戳：每轮最后一条显示；同人相邻两条间隔 >1 分钟才额外显示。
- 头像：每轮第一条旁边；头像与气泡垂直居中（时间戳绝对定位在下方）。
- TA 正常回复是普通气泡；问卷/做决定/转账才用卡片。
- 拼接：标点只从「，。空格」里取；表情拼接 50% 前置 / 50% 后置，不加空格。
- 转账：我转 TA 先待收款，约 2.4s 后 TA 收下并留系统行；TA 转我需点「确认收款」。
- 电话：挂断/拒接/错过都往聊天里写一行 `kind:'call'` 系统字。
- 来电：每 30 分钟摇一次（`callChance/2`），无 1 小时间隔；拒接/错过有记录。
- 材质迁移、字体迁移等在 `store.js` 的 `_v` 里。
- 气泡库入口在 设置→美化，弹层用 iframe 预览，数据 `assets/bubbles.json`。

## 用户偏好

- 喜欢：玻璃/磨砂 ins 风、可爱带素材（猫爪/小动物）的气泡、简洁但有趣。
- 不喜欢：纸张米色在状态栏露出来、过多标点、太素的配色、弹层拥挤。
- 说话直接，改完会实际在手机 Safari 上测；提醒强刷（⌘/Ctrl+Shift+R）。

## 待办 / 已知问题

- **Safari 页面偶发放大**：疑似页面缩放被记住，已加输入框 16px 防聚焦放大；未最终确认。
- **气泡库部分素材是外链**（catbox/heliar 等），可能加载失败，看起来会“素”；可考虑把素材下载内嵌。
- 新会话要继续：先读本文件 + `git log --oneline -10`。
- 备份：数据只在用户浏览器，建议定期「设置→数据→导出备份」。

## 最后

如果这是一次全新会话：别急着改代码，先读 `HANDOFF.md` 和当前版本号，再问用户这次要做什么。
