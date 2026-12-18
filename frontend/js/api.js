/* ========================================
   BOOKSHELF - API CLIENT
======================================== */

const API_BASE_URL = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? 'http://localhost:5069/api'
    : 'https://bookshelf-api-028u.onrender.com/api';

const Api = {

    getToken() {
        return localStorage.getItem('bookshelf-token');
    },

    async request(endpoint, options = {}) {
        const token = this.getToken();

        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        let response;

        try {
            response = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });
        } catch (error) {
            throw new Error(
                'Não foi possível conectar ao servidor. Verifique se a API está funcionando.'
            );
        }

        const contentType = response.headers.get('content-type') || '';

        let data = null;

        if (contentType.includes('application/json')) {
            data = await response.json();
        }

        if (!response.ok) {
            if (response.status === 401) {
                const isAuthRoute =
                    endpoint.startsWith('/auth/') ||
                    endpoint === '/users';

                if (!isAuthRoute) {
                    localStorage.removeItem('bookshelf-token');
                    localStorage.removeItem('bookshelf-user');

                    const path = window.location.pathname;

                    if (path.includes('/pages/')) {
                        window.location.href = '../index.html';
                    } else {
                        window.location.href = 'index.html';
                    }

                    throw new Error('Sessão expirada. Faça login novamente.');
                }

                throw new Error(
                    data?.message || 'E-mail ou senha inválidos.'
                );
            }

            if (response.status === 403) {
                throw new Error('Você não tem permissão para realizar esta ação.');
            }

            if (response.status === 429) {
                throw new Error('Muitas tentativas. Aguarde um minuto e tente novamente.');
            }

            throw new Error(
                data?.message || 'Ocorreu um erro ao processar sua solicitação.'
            );
        }

        return data;
    },

    get(endpoint) {
        return this.request(endpoint, {
            method: 'GET'
        });
    },

    post(endpoint, body) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(body)
        });
    },

    put(endpoint, body) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(body)
        });
    },

    delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }
};