
/* ========================================
   BOOKSHELF - AUTENTICAÇÃO
======================================== */

const Auth = {

    showMessage(elementId, message) {
        const element = document.getElementById(elementId);

        if (!element) return;

        element.textContent = message;
        element.classList.add('visible');
    },

    hideMessage(elementId) {
        const element = document.getElementById(elementId);

        if (!element) return;

        element.textContent = '';
        element.classList.remove('visible');
    },

    initLogin() {
        const form = document.getElementById('loginForm');

        if (!form) return;

        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            this.hideMessage('loginError');

            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;

            const button = form.querySelector('button[type="submit"]');

            button.disabled = true;
            button.textContent = 'Entrando...';

            try {
                const response = await Api.post('/auth/login', {
                    email,
                    password
                });

                if (!response.token) {
                    throw new Error('A API não retornou um token de acesso.');
                }

                localStorage.setItem('bookshelf-token', response.token);
                localStorage.setItem(
                    'bookshelf-user',
                    JSON.stringify(response.user)
                );

                window.location.href = 'pages/biblioteca.html';

            } catch (error) {
                this.showMessage('loginError', error.message);
            } finally {
                button.disabled = false;
                button.textContent = 'Entrar na minha conta';
            }
        });
    },

    initRegister() {
        const form = document.getElementById('registerForm');

        if (!form) return;

        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            this.hideMessage('registerError');
            this.hideMessage('registerSuccess');

            const name = document.getElementById('name').value.trim();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const confirmPassword =
                document.getElementById('confirmPassword').value;

            if (password !== confirmPassword) {
                this.showMessage(
                    'registerError',
                    'As senhas não coincidem.'
                );
                return;
            }

            if (new TextEncoder().encode(password).length > 72) {
                this.showMessage(
                    'registerError',
                    'A senha ultrapassa o limite permitido.'
                );
                return;
            }

            const button = form.querySelector('button[type="submit"]');

            button.disabled = true;
            button.textContent = 'Criando conta...';

            try {
                await Api.post('/users', {
                    name,
                    email,
                    password
                });

                this.showMessage(
                    'registerSuccess',
                    'Conta criada com sucesso! Você já pode fazer login.'
                );

                form.reset();

            } catch (error) {
                this.showMessage('registerError', error.message);
            } finally {
                button.disabled = false;
                button.textContent = 'Criar minha conta';
            }
        });
    },

    logout() {
        localStorage.removeItem('bookshelf-token');
        localStorage.removeItem('bookshelf-user');

        const path = window.location.pathname;
        window.location.href = path.includes('/pages/')
            ? '../index.html'
            : 'index.html';
    },

    getCurrentUser() {
        const user = localStorage.getItem('bookshelf-user');

        return user ? JSON.parse(user) : null;
    },

    requireAuth() {
        if (!localStorage.getItem('bookshelf-token')) {
            const path = window.location.pathname;
            window.location.href = path.includes('/pages/')
                ? '../index.html'
                : 'index.html';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    Auth.initLogin();
    Auth.initRegister();
});
