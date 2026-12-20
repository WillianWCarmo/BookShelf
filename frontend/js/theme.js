const ThemeManager = {
    STORAGE_KEY: 'bookshelf-theme',

    init() {
        const saved = localStorage.getItem(this.STORAGE_KEY);
        const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';

        this.setTheme(saved || preferred, false);
        this.bindToggle();
        this.refreshIcons();
    },

    setTheme(theme, persist = true) {
        const next = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.style.colorScheme = next;

        if (persist) {
            localStorage.setItem(this.STORAGE_KEY, next);
        }

        const button = document.getElementById('themeToggle');
        if (button) {
            const isDark = next === 'dark';
            button.setAttribute(
                'aria-label',
                isDark ? 'Ativar modo claro' : 'Ativar modo escuro'
            );

            // Mantém ícone lucide ou texto simples
            if (button.querySelector('[data-lucide]') || button.querySelector('svg')) {
                button.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="sidebar-icon"></i><span>Modo ${isDark ? 'claro' : 'escuro'}</span>`;
            } else if (!button.textContent.trim() || button.textContent.includes('tema') || button.textContent.includes('Modo') || button.textContent.includes('Alterar')) {
                const iconSpan = button.querySelector('.sidebar-icon');
                if (iconSpan && !iconSpan.querySelector('svg') && !iconSpan.hasAttribute('data-lucide')) {
                    iconSpan.textContent = isDark ? '☀' : '☾';
                }
            }
        }

        this.refreshIcons();
    },

    toggle() {
        const current = document.documentElement.getAttribute('data-theme');
        this.setTheme(current === 'dark' ? 'light' : 'dark');
    },

    bindToggle() {
        const button = document.getElementById('themeToggle');
        if (!button || button.dataset.themeBound === '1') return;
        button.dataset.themeBound = '1';
        button.addEventListener('click', (event) => {
            event.preventDefault();
            this.toggle();
        });
    },

    refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }
};

// Aplica tema o quanto antes para reduzir flash
(function earlyTheme() {
    try {
        const saved = localStorage.getItem('bookshelf-theme');
        const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        const theme = saved || preferred;
        document.documentElement.setAttribute('data-theme', theme);
        document.documentElement.style.colorScheme = theme;
    } catch (_) { /* ignore */ }
})();

document.addEventListener('DOMContentLoaded', () => ThemeManager.init());
