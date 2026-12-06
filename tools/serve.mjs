import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = join(import.meta.dirname, '..', 'dist');
const PORT = Number(process.env.PORT ?? 5173);

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.woff2': 'font/woff2',
	'.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', 'http://localhost');
	let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
	if (path === '/' || path === '\\') path = '/index.html';
	const file = join(ROOT, path);

	try {
		if (!(await stat(file)).isFile()) throw new Error('not a file');
		const data = await readFile(file);
		const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' };
		if (file.endsWith('.woff2')) headers['access-control-allow-origin'] = '*';
		res.writeHead(200, headers);
		res.end(data);
	} catch {
		res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
		res.end('Not found');
	}
}).listen(PORT, '127.0.0.1', () => console.log(`shared preview: http://localhost:${PORT}/`));
