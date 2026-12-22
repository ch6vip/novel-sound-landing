# 什锦铺 · 产品官网

什锦铺的静态三页官网：小说 / 听书 / 短剧 / 漫剧 / 漫画聚合应用，界面基于 Flutter、核心基于 Rust，支持 Android、Windows、macOS、Linux 与 iOS 预览版。

站点采用温润纸白底色、清晰中文排版与克制的珊瑚红点缀，介绍、下载、赞助三页共用统一的导航、主题切换与深色模式。产品界面以应用实机截图呈现，Logo、平台图标与阅读演示由站内 SVG / CSS 绘制，不依赖第三方运行时。无框架、无构建步骤，静态资源可直接部署。

## 本地预览与校验

```bash
npm run dev            # 零依赖 Node 静态服务器，默认 http://localhost:4173
npm run check          # 校验 3 页契约、产品内容、Release 同步标记、本地资源、ID 唯一性与 JS 语法
python -m http.server 4173
```

`npm run dev` 与 `npm run check` 仅使用 Node.js 标准库，没有第三方依赖，不需要 `npm install`。

## PR 回归检查

针对 `main` 的 PR 会运行 `.github/workflows/pr-checks.yml`。测试使用模拟版本和本地静态服务器，无需 GitHub Token，也不会下载应用安装包。

```bash
npm test                                     # 静态校验和版本同步回归
python -m pip install -r tests/requirements.txt
python -m playwright install --only-shell chromium
python tests/download_browser.py             # 浏览器交互和无脚本降级
```

下载页支持通过 `download.html?platform=windows` 等链接直达指定平台。可用值为 `android`、`windows`、`macos`、`linux`、`ios`。Linux 和 iOS 默认打开预览版。清单加载失败时可通过「查看全部版本」进入 GitHub Releases。

## 目录

```
fq-landing/
├─ index.html                    首页：五大频道、交互试读、功能介绍、实机截图与免责声明
├─ download.html                 下载页：正式版 / 预览版、国内加速 / GitHub 线路、Android / Windows / macOS / Linux / iOS 安装包
├─ sponsor.html                  赞助页：爱发电官方入口与微信 / 支付宝收款码，不展示赞助者名单
├─ favicon.ico
├─ robots.txt
├─ .nojekyll                     GitHub Pages 用，跳过 Jekyll
├─ .github/workflows/
│  ├─ pr-checks.yml              静态契约、版本同步及浏览器回归
│  └─ sync-release.yml           定时 / 手动自动同步主仓库最新 Release（更新 index / download / releases.json）
├─ assets/
│  ├─ css/
│  │  ├─ tokens.css              设计令牌、浅 / 深色主题与系统字体栈
│  │  ├─ site.css                Reset、按钮、顶栏、三页布局与响应式样式
│  │  └─ shots.css               首屏设备、试读纸色与截图画廊样式
│  ├─ data/
│  │  └─ releases.json           由 sync_release.mjs 生成的最近 10 个版本与多平台构建清单
│  ├─ js/
│  │  └─ site.js                 无依赖交互脚本：主题、导航、试读字号与纸色、截图放大、下载联动
│  ├─ img/                       Logo、远山插画、应用截图、微信 / 支付宝收款码、分享图 og.jpg
│  └─ fonts/                     旧版展示字体子集（当前三页使用系统字体栈，不再加载）
├─ scripts/
│  ├─ serve.mjs                  零依赖本地静态服务器（含目录穿越防护）
│  ├─ verify.mjs                 零依赖 3 页契约、产品内容与静态完整性校验脚本
│  ├─ build_fonts.py             旧版字体子集生成脚本（当前页面不加载自托管字体）
│  ├─ sync_release.mjs           从 GitHub Release 同步版本、包大小与下载链接到相关页面
│  └─ configure_site.mjs         为全部 3 页配置正式站点 canonical 与分享图元信息
├─ package.json
└─ README.md
```

## 内容与素材来源

| 内容 | 来源 |
| --- | --- |
| 文案、功能、安装要求 | [应用源码 README](https://github.com/ch6vip/novel-sound#readme)、应用内设置页与实机界面 |
| 首页 / 阅读 / 书架 / 主题截图 | MuMu 模拟器实拍（经典主题，1080×2340，缩放至 600px 宽） |
| Logo、平台图标与界面示意 | 站内 SVG / CSS 绘制，无第三方素材 |
| 品牌点缀色 | 应用经典主题珊瑚红 `#E0442D` |

四张真机截图均为 600×1300；`home-light.webp` 另导出 300×650 版本，通过 `srcset` 按屏幕尺寸与像素密度选择。更新截图时保持同名覆盖即可。

## 维护脚本

- **静态契约校验**：运行 `npm run check`，一次校验 3 个 HTML 页面、共用导航、Release 同步标记、JSON-LD、`site-meta`、产品内容要点、本地资源路径、每页 ID 唯一性以及所有 JS/MJS 语法。
- **同步版本与安装包**：发布应用新版本后运行 `npm run release`。命令单次拉取 GitHub 最近 15 条 Release，校验最新正式版两个 APK 与 Windows ZIP 的存在性、有效文件大小及北京时间发布日期，自动生成 `assets/data/releases.json`（含正式版、预览版与历史版本及 macOS / Linux / iOS 构建），并同步更新 `index.html` 与 `download.html` 的兜底直链与 JSON-LD；支持读取 `GITHUB_TOKEN` 避免限流。页面运行时会读取同一份清单刷新全部平台链接，页面访问不调用 GitHub API；禁用 JavaScript 时仍可直接通过 GitHub 官方直链下载兜底包。
- **下载通道与线路**：`download.html` 提供正式版 / 预览版通道切换，以及「国内加速（`gh-proxy.com`）」/「GitHub 官方」线路切换，并记住线路偏好。所有安装包由 `assets/data/releases.json` 驱动；如需更换加速域名，修改 `assets/js/site.js` 顶部的 `PROXY_PREFIX` 即可。
- **自动同步（GitHub Actions）**：仓库内置 `.github/workflows/sync-release.yml`，每 6 小时自动检查主仓库最新 Release，有更新时自动提交并推送 `index.html`、`download.html` 与 `assets/data/releases.json`。
- **字体子集**：当前三页使用系统字体栈，不加载 `assets/fonts/` 下的 woff2；旧版字体文件与 `scripts/build_fonts.py` 仅作保留，恢复自托管字体时再运行 `npm run fonts`（需 Python、`fonttools`、`brotli`）。
- **配置正式域名**：部署到正式 HTTPS 域名后运行 `npm run site -- https://your-domain.example/`，自动为全部 3 个页面写入对应 `canonical`、`og:url`、`og:image` 与 `twitter:image`。

## 部署

纯静态站点，上传整个目录即可：

- **GitHub Pages**：推送到仓库并选择根目录；`.nojekyll` 已就位。
- **Vercel / Netlify / Cloudflare Pages**：构建命令留空，输出目录填 `.`。
- **自有服务器**：任意静态文件服务，所有本地资源与页面跳转均使用相对路径。

## 说明

官网只做产品介绍与下载引导。什锦铺是非官方第三方客户端，与番茄小说及其运营方无隶属、合作或授权关系；在线内容来自用户本人账号可访问的内容，本项目不提供、不托管、不存储作品，也不绕过付费或访问权限。导入的 TXT / EPUB 与 legado 书源由用户自行提供，请确保拥有合法使用权并遵守相应平台条款。
