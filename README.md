# Ethan Static

`www.ethan929.com` 与 `blog.ethan929.com` 的公共静态资源项目：设计令牌、导航、主题按钮、页脚、Toast、菜单逻辑与字体。

## 边界

**只放两站真正相同的部分。**

| 公共层 | 留在各站 |
|---|---|
| 17 个设计令牌（亮/暗/跟随系统） | 站点专属令牌（分类色、代码工具栏、品牌色…） |
| `*`、滚动条、表单继承、`::selection`、`.mobile-only/.desktop-only` | `html` / `body` / `code` 的字体与字号 |
| `.nav-brand`、`.nav-links`、`.nav-dropdown`、`.menu-toggle`、分割线、激活态 | `.navbar` 定位、`.nav-container` 最大宽度 |
| `.theme-toggle-btn`、`.lang-toggle-btn`、太阳/月牙路径动画 | `.back-home-btn`、按钮的具体位置 |
| 语言、主题、移动菜单按钮使用的 SVG 图标源 | 按钮 HTML、语言目标、无障碍标签 |
| `footer p/a` 链接样式 | `footer` 容器宽度与间距 |
| `.toast-notice` 全套 | — |
| 跨子域主题偏好、菜单切换/收起、ESC 关闭弹窗与 Toast 提示 | 赞赏码图片、弹窗控制及各站页面逻辑 |
| 首帧主题初始化脚本 | 页面内容及站点专属文案 |
| Musical ×4、Icons-Regular | GSF / Inter / JetBrains / Encode / 思源等**各自子集** |

字体只共享逐字节相同的 5 个文件。其他字体虽然同族，但两站子集不同，不能共用同一 URL。

## 构建

```bash
npm run build      # 产出 dist/
npm run preview    # 构建后在 http://localhost:5173/ 预览
```

产物：

```text
dist/
├─ index.html                 # 组件预览（令牌色板 / 导航 / 主题按钮 / Toast）
├─ manifest.json              # 版本、资源哈希与路径、字体清单
├─ s/<css-hash>/site.css      # 内容寻址，immutable
├─ s/<js-hash>/site.js        # 内容寻址，immutable
├─ s/<init-hash>/theme-init.js # 内容寻址，immutable
├─ s/<icons-hash>/icons.json  # 共享内联 SVG 源码，供消费站构建时使用
├─ v1/site.css                # 稳定别名，短缓存
├─ v1/site.js                 # 稳定别名，短缓存
├─ v1/theme-init.js           # 稳定别名，短缓存
├─ f/<font-hash>/*.woff2      # 内容寻址，immutable + CORS
├─ _headers
└─ _redirects
```

`STATIC_FONT_BASE` 可覆盖字体基址（默认 `https://static.ethan929.com`），本地预览时可设为空串以使用相对路径：

```powershell
$env:STATIC_FONT_BASE=''; npm run build
```

## Cloudflare Pages

- GitHub 仓库：`KabulMus/MyStatic`
- Cloudflare Pages 项目名：`static`
- Build command：`npm run build`
- Build output directory：`dist`
- 自定义域名：`static.ethan929.com`

首次部署后，把 `_headers` 里的缓存与 CORS 规则在响应中核对一遍：

```bash
curl -I https://static.ethan929.com/f/<hash>/Icons-Regular.woff2
```

应看到 `access-control-allow-origin: *` 与 `cache-control: public, max-age=31536000, immutable`。

## 两个站点如何消费

- **CSS**：构建期把 `dist/v1/site.css` 同步为站点内的 `vendor/site.css`，并排在站点样式之前（见两站的 `npm run sync:static`）。
- **JavaScript**：构建期把 `dist/v1/site.js` 同步为两站本地的 `site.js`，主题手动偏好通过 `Domain=ethan929.com` 的会话 Cookie 在 `www` 与 `blog` 子域间同步；首次绘制前的内联 `theme-init.js` 读取同一偏好，未手动选择时仍跟随系统。菜单与文档级交互（点击外部收起菜单、ESC 关闭弹窗）及 Toast 也由公共脚本处理；赞赏码图片、弹窗控制等站点差异仍留在各站。消费站可定义 `syncThemeAssets(theme)` 处理各自主题资源。
- **按钮图标**：语言、主题（太阳/月亮）与移动菜单图标由 MyStatic 单一维护；构建期同步 SVG 源码并内联到站点模板，保留各站的按钮语义、语言目标与无障碍标签，不增加浏览器图标请求。
- **字体**：共享 CSS 里的 `@font-face` 直接引用 `static.ethan929.com` 的内容寻址 URL，两站不再各自托管这 5 个文件。

修改公共样式、脚本、图标或字体后的顺序：

1. 在 `MyStatic` 改源文件并 `npm run build`；
2. 部署 `MyStatic`；
3. 在本地两站运行 `npm run build` 时会自动同步 `../MyStatic/dist`；也可单独运行 `npm run sync:static`；
4. 提交两站生成的同步产物并照常部署。独立 CI 若未检出 `MyStatic`，会使用仓库里已提交的副本。
