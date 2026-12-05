function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (typeof window.syncThemeAssets === 'function') window.syncThemeAssets(theme);
}

function getSystemTheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function initTheme() {
    const savedTheme = sessionStorage.getItem('user-theme');
    applyTheme(savedTheme || getSystemTheme());
}

function toggleTheme() {
    const newTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    sessionStorage.setItem('user-theme', newTheme);
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
    sessionStorage.removeItem('user-theme');
    applyTheme(event.matches ? 'dark' : 'light');
});

document.addEventListener('DOMContentLoaded', initTheme);

function toggleMenu(show) {
    const dropdown = document.getElementById('nav-dropdown');
    const toggleBtn = document.querySelector('.menu-toggle');
    const shouldShow = show === undefined ? !dropdown.classList.contains('active') : show;
    dropdown.classList.toggle('active', shouldShow);
    if (toggleBtn) toggleBtn.classList.toggle('active', shouldShow);
}

document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('click', (event) => {
        const dropdown = document.getElementById('nav-dropdown');
        const toggleBtn = document.querySelector('.menu-toggle');
        if (dropdown?.classList.contains('active') && !dropdown.contains(event.target) && !toggleBtn.contains(event.target)) {
            toggleMenu(false);
        }
    }, true);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            document.querySelectorAll('.modal-overlay').forEach((overlay) => window.toggleModal(overlay.id, false));
        }
    });
});

function showToast(message, isError = false) {
    const toast = document.getElementById('global-toast');
    if (!toast) return;
    const icon = toast.querySelector('svg');
    const text = toast.querySelector('span');

    text.innerText = message;
    if (isError) {
        toast.style.borderColor = '#ef4444';
        icon.innerHTML = '<path d="M18 6L6 18M6 6l12 12" style="stroke: #ef4444"/>';
    } else {
        toast.style.borderColor = 'var(--primary-blue)';
        icon.innerHTML = '<path d="M20 6L9 17l-5-5" style="stroke: var(--primary-blue)"/>';
    }

    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}
