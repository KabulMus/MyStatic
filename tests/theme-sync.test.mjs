import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const siteSource = readFileSync(join(ROOT, 'src', 'site.js'), 'utf8');
const themeInitSource = readFileSync(join(ROOT, 'src', 'theme-init.js'), 'utf8');

function createPage(hostname, cookies = new Map(), savedTheme = null) {
    const storage = new Map();
    if (savedTheme) storage.set('user-theme', savedTheme);
    const listeners = new Map();
    const cookieWrites = [];
    const attributes = new Map();
    const mediaListeners = [];
    const animationFrames = [];
    const mediaQuery = {
        matches: false,
        addEventListener: (type, listener) => {
            if (type === 'change') mediaListeners.push(listener);
        },
    };
    const reducedMotionQuery = { matches: false };
    const document = {
        visibilityState: 'visible',
        body: { appendChild: () => {} },
        querySelector: () => null,
        querySelectorAll: () => [],
        documentElement: {
            getAttribute: (name) => attributes.get(name) ?? null,
            setAttribute: (name, value) => attributes.set(name, value),
            removeAttribute: (name) => attributes.delete(name),
        },
        addEventListener: (name, listener) => {
            if (!listeners.has(name)) listeners.set(name, []);
            listeners.get(name).push(listener);
        },
    };
    Object.defineProperty(document, 'cookie', {
        get: () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
        set: (value) => {
            cookieWrites.push(value);
            const [pair, ...options] = value.split(';');
            const separator = pair.indexOf('=');
            const name = pair.slice(0, separator);
            const cookieValue = pair.slice(separator + 1);
            if (options.some((option) => option.trim().toLowerCase() === 'max-age=0')) {
                cookies.delete(name);
            } else {
                cookies.set(name, cookieValue);
            }
        },
    });

    const window = {
        location: { hostname, protocol: 'https:' },
        matchMedia: (query) => query.includes('prefers-reduced-motion') ? reducedMotionQuery : mediaQuery,
        visualViewport: { scale: 1 },
        addEventListener: () => {},
    };
    const sessionStorage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.delete(key),
    };
    const context = vm.createContext({
        window,
        document,
        sessionStorage,
        requestAnimationFrame: (callback) => animationFrames.push(callback),
    });
    return {
        context,
        attributes,
        cookies,
        cookieWrites,
        mediaListeners,
        reducedMotionQuery,
        storage,
        flushAnimationFrame() {
            for (const callback of animationFrames.splice(0)) callback();
        },
        dispatchDOMContentLoaded() {
            for (const listener of listeners.get('DOMContentLoaded') ?? []) listener();
        },
    };
}

test('shared preference wins over stale per-site storage and is read by sibling sites', () => {
    const cookies = new Map([['ethan-user-theme', 'dark']]);
    const blog = createPage('blog.ethan929.com', cookies, 'light');

    vm.runInContext(themeInitSource, blog.context);
    assert.equal(blog.attributes.get('data-theme'), 'dark');
    vm.runInContext(siteSource, blog.context);
    blog.dispatchDOMContentLoaded();
    vm.runInContext('toggleTheme()', blog.context);

    assert.equal(blog.attributes.get('data-theme'), 'light');
    assert.equal(cookies.get('ethan-user-theme'), 'light');
    assert.match(blog.cookieWrites.at(-1), /Domain=ethan929\.com/);
    assert.match(blog.cookieWrites.at(-1), /SameSite=Lax/);
    assert.match(blog.cookieWrites.at(-1), /Secure/);
    assert.doesNotMatch(blog.cookieWrites.at(-1), /Max-Age/);

    const mainSite = createPage('www.ethan929.com', cookies, 'dark');
    vm.runInContext(themeInitSource, mainSite.context);
    assert.equal(mainSite.attributes.get('data-theme'), 'light');
    vm.runInContext(siteSource, mainSite.context);
    mainSite.dispatchDOMContentLoaded();
    assert.equal(mainSite.attributes.get('data-theme'), 'light');
});

test('system preference changes clear the shared manual preference', () => {
    const cookies = new Map([['ethan-user-theme', 'light']]);
    const page = createPage('blog.ethan929.com', cookies, 'light');
    vm.runInContext(siteSource, page.context);

    page.mediaListeners[0]({ matches: true });

    assert.equal(page.attributes.get('data-theme'), 'dark');
    assert.equal(page.storage.has('user-theme'), false);
    assert.equal(cookies.has('ethan-user-theme'), false);
});

test('existing session preference migrates to the shared cookie', () => {
    const cookies = new Map();
    const page = createPage('blog.ethan929.com', cookies, 'dark');
    vm.runInContext(themeInitSource, page.context);
    vm.runInContext(siteSource, page.context);

    page.dispatchDOMContentLoaded();

    assert.equal(page.attributes.get('data-theme'), 'dark');
    assert.equal(cookies.get('ethan-user-theme'), 'dark');
    assert.match(page.cookieWrites[0], /Domain=ethan929\.com/);
});

test('local development keeps using sessionStorage without setting a domain cookie', () => {
    const cookies = new Map();
    const page = createPage('localhost', cookies, 'dark');
    page.context.window.location.protocol = 'http:';

    vm.runInContext(themeInitSource, page.context);
    vm.runInContext(siteSource, page.context);
    page.dispatchDOMContentLoaded();
    vm.runInContext('toggleTheme()', page.context);

    assert.equal(page.attributes.get('data-theme'), 'light');
    assert.equal(page.storage.get('user-theme'), 'light');
    assert.equal(cookies.size, 0);
    assert.equal(page.cookieWrites.length, 0);
});

test('theme switching suppresses page transitions for one frame', () => {
    const page = createPage('localhost');
    vm.runInContext(themeInitSource, page.context);
    vm.runInContext(siteSource, page.context);

    vm.runInContext('toggleTheme()', page.context);
    assert.equal(page.attributes.has('data-theme-switching'), true);

    page.flushAnimationFrame();
    assert.equal(page.attributes.has('data-theme-switching'), true);

    page.flushAnimationFrame();
    assert.equal(page.attributes.has('data-theme-switching'), false);
});

test('manual theme changes use view transitions unless reduced motion is preferred', () => {
    const page = createPage('localhost');
    let transitionCount = 0;
    page.context.document.startViewTransition = (update) => {
        transitionCount += 1;
        update();
        return { finished: Promise.resolve() };
    };
    vm.runInContext(themeInitSource, page.context);
    vm.runInContext(siteSource, page.context);

    vm.runInContext('toggleTheme()', page.context);
    assert.equal(transitionCount, 1);
    assert.equal(page.attributes.get('data-theme'), 'dark');

    page.reducedMotionQuery.matches = true;
    vm.runInContext('toggleTheme()', page.context);
    assert.equal(transitionCount, 1);
    assert.equal(page.attributes.get('data-theme'), 'light');

    page.reducedMotionQuery.matches = false;
    page.context.document.visibilityState = 'hidden';
    vm.runInContext('toggleTheme()', page.context);
    assert.equal(transitionCount, 1);
    assert.equal(page.attributes.get('data-theme'), 'dark');

    page.context.document.visibilityState = 'visible';
    page.context.window.visualViewport.scale = 1.2;
    vm.runInContext('toggleTheme()', page.context);
    assert.equal(transitionCount, 1);
    assert.equal(page.attributes.get('data-theme'), 'light');
});
