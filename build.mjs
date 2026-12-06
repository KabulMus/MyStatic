import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { icons } from './src/icons.js';

const ROOT = import.meta.dirname;
const DIST = join(ROOT, 'dist');
const FONT_BASE = (process.env.STATIC_FONT_BASE ?? 'https://static.ethan929.com').replace(/\/+$/, '');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

const CSS_ORDER = ['tokens.css', 'reset.css', 'doodles.css', 'nav.css', 'controls.css', 'footer.css', 'toast.css'];

const FONTS = [
	{ dir: 'musical', file: 'Musical-Light.woff2', family: 'Musical', weight: '300', display: 'swap' },
	{ dir: 'musical', file: 'Musical-Regular.woff2', family: 'Musical', weight: '400', display: 'swap' },
	{ dir: 'musical', file: 'Musical-Semibold.woff2', family: 'Musical', weight: '600', display: 'swap' },
	{ dir: 'musical', file: 'Musical-Bold.woff2', family: 'Musical', weight: '700', display: 'swap' },
	{ dir: 'icons', file: 'Icons-Regular.woff2', family: 'Icons', weight: '400', display: 'block', ligatures: true },
];

const sha = (buf, len = 12) => createHash('sha256').update(buf).digest('hex').slice(0, len);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const fontFaces = [];
const fontManifest = [];

for (const font of FONTS) {
	const source = join(ROOT, 'fonts', font.dir, font.file);
	const buf = readFileSync(source);
	const hash = sha(buf, 8);
	const outDir = join(DIST, 'f', hash);
	mkdirSync(outDir, { recursive: true });
	writeFileSync(join(outDir, font.file), buf);
	fontManifest.push({ file: font.file, hash, bytes: buf.length, url: `${FONT_BASE}/f/${hash}/${font.file}` });

	const extra = font.ligatures ? ';font-feature-settings:"liga" 1' : '';
	fontFaces.push(
		`@font-face{font-family:'${font.family}';` +
		`src:url('${FONT_BASE}/f/${hash}/${font.file}') format('woff2');` +
		`font-weight:${font.weight};font-style:normal;font-display:${font.display}${extra};}`
	);
}

const body = CSS_ORDER.map((file) => readFileSync(join(ROOT, 'src', file), 'utf8').trim()).join('\n\n')
	.replace(/url\((['"]?)__inline-svg:([\w.-]+)\1\)/g, (_match, _quote, file) => {
		const svg = readFileSync(join(ROOT, 'src', 'assets', file), 'utf8')
			.replace(/<!--[\s\S]*?-->/g, '')
			.replace(/>\s+</g, '><')
			.replace(/\s+/g, ' ')
			.trim();
		return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
	});
const siteJs = readFileSync(join(ROOT, 'src', 'site.js'));
const jsHash = sha(siteJs);
const themeInit = readFileSync(join(ROOT, 'src', 'theme-init.js'));
const themeInitHash = sha(themeInit);
const iconsJson = Buffer.from(`${JSON.stringify(icons, null, 2)}\n`);
const iconsHash = sha(iconsJson);

const banner =
	`/*! ethan-static v${pkg.version} | shared tokens, chrome components and fonts\n` +
	` *  Source: https://github.com/KabulMus/MyStatic\n` +
	` *  Fonts:  ${FONT_BASE}/f/<content-hash>/\n` +
	` */\n`;

const css = `${banner}\n/* --- 0. 字体声明（共享字体，内容寻址） --- */\n${fontFaces.join('\n')}\n\n${body}\n`;
const cssHash = sha(Buffer.from(css, 'utf8'));

mkdirSync(join(DIST, 's', cssHash), { recursive: true });
writeFileSync(join(DIST, 's', cssHash, 'site.css'), css);
mkdirSync(join(DIST, 's', jsHash), { recursive: true });
writeFileSync(join(DIST, 's', jsHash, 'site.js'), siteJs);
mkdirSync(join(DIST, 's', themeInitHash), { recursive: true });
writeFileSync(join(DIST, 's', themeInitHash, 'theme-init.js'), themeInit);
mkdirSync(join(DIST, 's', iconsHash), { recursive: true });
writeFileSync(join(DIST, 's', iconsHash, 'icons.json'), iconsJson);
mkdirSync(join(DIST, 'v1'), { recursive: true });
writeFileSync(join(DIST, 'v1', 'site.css'), css);
writeFileSync(join(DIST, 'v1', 'site.js'), siteJs);
writeFileSync(join(DIST, 'v1', 'theme-init.js'), themeInit);

const manifest = {
	version: pkg.version,
	cssHash,
	cssPath: `/s/${cssHash}/site.css`,
	alias: '/v1/site.css',
	jsHash,
	jsPath: `/s/${jsHash}/site.js`,
	jsAlias: '/v1/site.js',
	themeInitHash,
	themeInitPath: `/s/${themeInitHash}/theme-init.js`,
	themeInitAlias: '/v1/theme-init.js',
	iconsHash,
	iconsPath: `/s/${iconsHash}/icons.json`,
	fontBase: FONT_BASE,
	fonts: fontManifest,
};
writeFileSync(join(DIST, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const template = readFileSync(join(ROOT, 'src', 'index.html'), 'utf8');
writeFileSync(
	join(DIST, 'index.html'),
	template
		.replaceAll('{{VERSION}}', pkg.version)
		.replaceAll('{{CSS_HASH}}', cssHash)
		.replaceAll('{{CSS_PATH}}', `/s/${cssHash}/site.css`)
		.replaceAll('{{ICON_GLOBE}}', icons.globe)
		.replaceAll('{{ICON_MENU}}', icons.menu)
		.replaceAll('{{ICON_SUN}}', icons.sun)
		.replaceAll('{{ICON_MOON}}', icons.moon)
);

for (const file of ['_headers', '_redirects']) {
	copyFileSync(join(ROOT, file), join(DIST, file));
}

const kb = (css.length / 1024).toFixed(1);
console.log(`ethan-static v${pkg.version}`);
console.log(`  css   /s/${cssHash}/site.css  (${kb} KB)`);
console.log(`  alias /v1/site.css`);
console.log(`  js    /s/${jsHash}/site.js`);
console.log(`  init  /s/${themeInitHash}/theme-init.js`);
console.log(`  icons /s/${iconsHash}/icons.json`);
console.log(`  fonts ${fontManifest.map((f) => `${f.file} -> /f/${f.hash}/`).join(', ')}`);
console.log(`  out   ${DIST}`);
