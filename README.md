# 什锦铺 · 产品官网

什锦铺（fqapp）的静态多页面官网：小说 / 听书 / 短剧 / 漫剧 / 漫画聚合应用，支持 Android 与 Windows。

网站采用 Apple 旗舰纯净视觉体系（极简纯白留白、超大实机聚焦、无边框画布与可选深色模式），按独立职责拆分为 **5 个专注页面**，支持浏览器原生平滑跨页转场（View Transitions）。无框架、无构建步骤，静态资源可直接部署。

## 本地预览与校验

```bash
npm run dev            # 零依赖 Node 静态服务器，默认 http://localhost:4173
npm run check          # 校验全部 5 页静态契约、Release 同步标记、本地资源、ID 唯一性与 JS 语法
python -m http.server 4173
```

`npm run dev` 与 `npm run check` 仅使用 Node.js 标准库，没有第三方依赖，不需要 `npm install`。

## 目录

```
fq-landing/
├─ index.html                    首页：巨幅首屏、三机交互展台与核心入口
├─ features.html                 功能体验：四场景交互展台、实时试读台与三套外观展示
├─ download.html                 下载安装：多平台分段切换（Android / Windows / macOS / Linux / iOS）、正式版倒序平铺与独立测试预览版
├─ faq.html                      常见疑问：实时关键词搜索、分类筛选与问题解答
├─ community.html                社区与赞助：QQ 交流群、GitHub 共建与自愿赞助
├─ favicon.ico
├─ robots.txt
├─ .nojekyll                     GitHub Pages 用，跳过 Jekyll
├─ .github/workflows/
│  └─ sync-release.yml           定时 / 手动自动同步主仓库最新 Release（更新 index / download / faq / releases.json）
├─ assets/
│  ├─ css/
│  │  ├─ tokens.css              CSS @layer 顺序、本地字体与 Apple 浅/深色令牌
│  │  ├─ base.css                Reset、排版、跨页平滑转场与无障碍覆写
│  │  ├─ components.css          共享顶栏、页脚、按钮、手机硬件框、弹窗与 Toast
│  │  └─ pages.css               5 个独立页面的专属布局与响应式断点
│  ├─ data/
│  │  └─ releases.json           由 sync_release.mjs 生成的最近 10 个版本与多平台构建清单
│  ├─ js/
│  │  ├─ main.js                 ES Module 入口与模块故障隔离引导
│  │  └─ modules/                theme / navigation / hero-stage / scenes / reader-playground /
│  │                             appearance / download / faq / community / reveal / toast
│  ├─ img/                       应用界面、Logo、二维码、分享图 og.jpg
│  └─ fonts/                     子集化的 Noto Serif SC（试读宋体）与 Roboto Mono
├─ scripts/
│  ├─ serve.mjs                  零依赖本地静态服务器（含目录穿越防护）
│  ├─ verify.mjs                 零依赖多页面契约与静态完整性校验脚本
│  ├─ build_fonts.py             按 features.html 试读样张重新子集化字体
│  ├─ sync_release.mjs           从 GitHub Release 同步版本、包大小与下载链接到相关页面
│  └─ configure_site.mjs         为全部 5 页配置正式站点 canonical 与分享图元信息
├─ package.json
└─ README.md
```

## 内容与素材来源

| 内容 | 来源 |
| --- | --- |
| 文案、功能、安装要求、FAQ | `../fqapp/README.md`、应用内设置页 |
| 首页浅色 / 深色 / 墨水屏、书架、阅读页、主题页 | MuMu 模拟器实拍（经典主题，1080×2340，缩放至 600px 宽） |
| Logo、QQ 群与赞助二维码 | `../fqapp/assets/images/`、`../fqapp/.github/` |
| 品牌点缀色 | 应用经典主题珊瑚红 `#E0442D` |

三张首页截图各有 600×1300 与 300×650 两个版本，通过 `srcset` 按屏幕尺寸与像素密度选择；更新首页截图时同步导出对应的 `-300.webp`。QQ 群与赞助二维码使用无损 WebP 并保持白底清晰可扫，支持点击弹窗放大。

## 维护脚本

- **静态契约校验**：运行 `npm run check`，一次性校验全部 5 个 HTML 页面、Release 同步标记、JSON-LD、`site-meta`、`features.html` 试读样张、本地资源路径、每页 ID 唯一性以及所有 JS/MJS 语法。
- **同步版本与安装包**：发布应用新版本后运行 `npm run release`。命令单次拉取 GitHub 最近 15 条 Release，校验最新正式版两个 APK 与 Windows ZIP 的存在性、有效文件大小及北京时间发布日期，自动生成 `assets/data/releases.json`（含正式版、预览版与历史版本及 macOS / Linux / iOS 构建），并同步更新 `index.html`、`download.html` 与 `faq.html` 的兜底直链与 JSON-LD；支持读取 `GITHUB_TOKEN` 避免限流。页面访问不调用 GitHub API，禁用 JavaScript 仍可直接通过 GitHub 官方直链下载。
- **下载加速代理**：`download.html` 对每个构建包直接提供「国内加速（`gh-proxy.com`）」与「GitHub 官方」双按钮，点击任一线路会记住偏好并同步到首页下载按钮；如需更换加速域名，修改 `assets/js/modules/download.js` 顶部的 `PROXY_PREFIX` 即可。
- **自动同步（GitHub Actions）**：仓库内置 `.github/workflows/sync-release.yml`，每 6 小时自动检查主仓库最新 Release，有更新时自动提交并推送 `index.html`、`download.html`、`faq.html` 与 `assets/data/releases.json`。
- **重生成字体子集**：修改 `features.html` 中试读样张（`.demo-text`）文案后运行 `npm run fonts`（需 Python、`fonttools`、`brotli`，且同级存在 `../fqapp/assets/fonts`）。
- **配置正式域名**：部署到正式 HTTPS 域名后运行 `npm run site -- https://your-domain.example/`，自动为全部 5 个页面写入对应 `canonical`、`og:url`、`og:image` 与 `twitter:image`。

## 部署

纯静态站点，上传整个目录即可：

- **GitHub Pages**：推送到仓库并选择根目录；`.nojekyll` 已就位。
- **Vercel / Netlify / Cloudflare Pages**：构建命令留空，输出目录填 `.`。
- **自有服务器**：任意静态文件服务，所有本地资源与页面跳转均使用相对路径。

## 说明

官网只做产品介绍与下载引导。在线内容来自第三方，版权归各自权利人；项目与内容提供方无隶属关系，不托管作品，不绕过付费或访问权限。
