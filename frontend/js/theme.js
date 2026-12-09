
// ========================================
// BOOKSHELF - GERENCIAMENTO DE TEMAS
// ========================================

const ThemeManager = {
    init() {
        const savedTheme = localStorage.getItem('bookshelf-theme');
        const preferredTheme = window.matchMedia(
            '(prefers-color-scheme: dark)'
        ).matches ? 'dark' : 'light';

        this.setTheme(savedTheme || preferredTheme);
        this.bindToggle();
    },

    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);

        localStorage.setItem('bookshelf-theme', theme);

        const button = document.getElementById('themeToggle');

        if (button) {
            button.textContent = theme === 'dark' ? '☀️' : '🌙';
            button.setAttribute(
                'aria-label',
                theme === 'dark'
                    ? 'Ativar modo claro'
                    : 'Ativar modo escuro'
            );
        }
    },

    toggle() {
        const currentTheme =
            document.documentElement.getAttribute('data-theme');

        this.setTheme(currentTheme === 'dark' ? 'light' : 'dark');
    },

    bindToggle() {
        const button = document.getElementById('themeToggle');

        if (button) {
            button.addEventListener('click', () => this.toggle());
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    ThemeManager.init();
});
