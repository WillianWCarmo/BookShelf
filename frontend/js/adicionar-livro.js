const AdicionarLivro = {
    debounceTimer: null,
    searchAbort: null,
    catalogItems: [],

    init() {
        Auth.requireAuth();

        const form = document.getElementById('bookForm');
        form?.addEventListener('submit', event => this.save(event));

        const queryInput = document.getElementById('catalogQuery');
        queryInput?.addEventListener('input', () => this.onSearchInput());

        document.getElementById('coverUrl')
            ?.addEventListener('input', () => this.updateCoverPreview());

        document.getElementById('clearCoverButton')
            ?.addEventListener('click', () => this.clearCover());

        document.getElementById('catalogResults')
            ?.addEventListener('click', event => {
                const item = event.target.closest('[data-catalog-index]');
                if (!item) return;

                this.selectResult(Number(item.dataset.catalogIndex));
            });
    },

    onSearchInput() {
        const query = document.getElementById('catalogQuery').value.trim();

        clearTimeout(this.debounceTimer);

        if (this.searchAbort) {
            this.searchAbort.abort();
            this.searchAbort = null;
        }

        if (query.length < 2) {
            this.hideCatalog();
            return;
        }

        this.setCatalogStatus('Buscando livros...', false);

        this.debounceTimer = setTimeout(() => {
            this.searchCatalog(query);
        }, 400);
    },

    async searchCatalog(query) {
        if (this.searchAbort) {
            this.searchAbort.abort();
        }

        const controller = new AbortController();
        this.searchAbort = controller;

        try {
            const data = await Api.request(
                `/books/search?query=${encodeURIComponent(query)}&maxResults=10`,
                { method: 'GET', signal: controller.signal }
            );

            if (controller.signal.aborted) return;

            this.catalogItems = Array.isArray(data?.items)
                ? data.items
                : [];

            if (this.catalogItems.length === 0) {
                this.setCatalogStatus(
                    'Nenhum livro encontrado para essa busca.',
                    false
                );

                document.getElementById('catalogResults').hidden = true;
                return;
            }

            this.renderCatalogResults();

            this.setCatalogStatus(
                `${this.catalogItems.length} resultado(s) encontrado(s). Clique para preencher.`,
                false
            );

        } catch (error) {
            if (error.name === 'AbortError') return;

            this.catalogItems = [];

            document.getElementById('catalogResults').hidden = true;

            this.setCatalogStatus(
                error.message || 'Erro ao pesquisar livros.',
                true
            );
        }
    },

    getCoverUrl(item) {
        const url = item?.coverUrl || item?.coverURL || null;

        if (!url) return null;

        try {
            const parsed = new URL(url);

            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
                return null;
            }

            return parsed.href;
        } catch {
            return null;
        }
    },

    renderCatalogResults() {
        const container = document.getElementById('catalogResults');

        container.innerHTML = this.catalogItems.map((item, index) => {
            const coverUrl = this.getCoverUrl(item);

            const cover = coverUrl
                ? `<img
                        src="${this.escape(coverUrl)}"
                        alt="Capa de ${this.escape(item.title || 'livro')}"
                        loading="lazy"
                        onerror="AdicionarLivro.handleCoverError(this)"
                   >`
                : `<div class="catalog-cover-fallback">📕</div>`;

            const meta = [
                item.publisher,
                item.publishedDate || item.year
            ].filter(Boolean).join(' · ');

            return `
                <button
                    type="button"
                    class="catalog-item"
                    data-catalog-index="${index}"
                >
                    <div class="catalog-cover">
                        ${cover}
                    </div>

                    <div class="catalog-info">
                        <strong class="catalog-title">
                            ${this.escape(item.title || 'Título desconhecido')}
                        </strong>

                        <span class="catalog-author">
                            ${this.escape(item.author || 'Autor desconhecido')}
                        </span>

                        ${meta ? `
                            <span class="catalog-meta">
                                ${this.escape(meta)}
                            </span>
                        ` : ''}
                    </div>
                </button>
            `;
        }).join('');

        container.hidden = false;
    },

    handleCoverError(img) {
        const fallback = document.createElement('div');

        fallback.className = 'catalog-cover-fallback';
        fallback.textContent = '📕';

        img.replaceWith(fallback);
    },

    selectResult(index) {
        const item = this.catalogItems[index];

        if (!item) return;

        document.getElementById('title').value = item.title || '';
        document.getElementById('author').value = item.author || '';
        document.getElementById('genre').value = item.genre || '';
        document.getElementById('description').value = item.description || '';

        const pagesInput = document.getElementById('totalPages');
        if (pagesInput && item.pages) {
            pagesInput.value = item.pages;
        }

        const coverUrl = this.getCoverUrl(item);

        document.getElementById('coverUrl').value = coverUrl || '';

        this.updateCoverPreview();

        this.hideCatalog();

        document.getElementById('catalogQuery').value = '';

        this.showMessage(
            'bookSuccess',
            coverUrl
                ? 'Livro selecionado! Capa e informações preenchidas automaticamente.'
                : 'Livro selecionado! Não encontramos uma capa disponível para esta edição.'
        );

        setTimeout(() => this.hideMessage('bookSuccess'), 4000);
    },

    updateCoverPreview() {
        const url = document.getElementById('coverUrl').value.trim();
        const wrap = document.getElementById('coverPreviewWrap');
        const img = document.getElementById('coverPreview');

        if (!url) {
            wrap.hidden = true;
            img.removeAttribute('src');
            return;
        }

        try {
            const parsed = new URL(url);

            if (!['http:', 'https:'].includes(parsed.protocol)) {
                throw new Error('URL inválida');
            }

            img.onload = () => {
                wrap.hidden = false;
            };

            img.onerror = () => {
                wrap.hidden = true;
            };

            img.src = parsed.href;

        } catch {
            wrap.hidden = true;
            img.removeAttribute('src');
        }
    },

    clearCover() {
        document.getElementById('coverUrl').value = '';
        this.updateCoverPreview();
    },

    setCatalogStatus(message, isError) {
        const el = document.getElementById('catalogStatus');

        el.textContent = message;
        el.classList.toggle('is-error', !!isError);
        el.hidden = !message;
    },

    hideCatalog() {
        document.getElementById('catalogResults').hidden = true;
        document.getElementById('catalogResults').innerHTML = '';
        document.getElementById('catalogStatus').hidden = true;

        this.catalogItems = [];
    },

    escape(value) {
        return String(value)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    },

    showMessage(elementId, message) {
        const element = document.getElementById(elementId);

        element.textContent = message;
        element.classList.add('visible');
    },

    hideMessage(elementId) {
        const element = document.getElementById(elementId);

        element.textContent = '';
        element.classList.remove('visible');
    },

    async save(event) {
        event.preventDefault();

        this.hideMessage('bookError');
        this.hideMessage('bookSuccess');

        const title = document.getElementById('title').value.trim();
        const author = document.getElementById('author').value.trim();
        const genre = document.getElementById('genre').value.trim();
        const coverUrl = document.getElementById('coverUrl').value.trim();
        const description = document.getElementById('description').value.trim();
        const status = document.getElementById('status').value;
        const ratingValue = document.getElementById('rating').value;
        const totalPagesValue = document.getElementById('totalPages')?.value;

        if (!title || !author) {
            this.showMessage('bookError', 'Preencha o título e o autor.');
            return;
        }

        const book = {
            title,
            author,
            genre: genre || null,
            coverUrl: coverUrl || null,
            description: description || null,
            status,
            rating: ratingValue ? Number(ratingValue) : null,
            price: document.getElementById('price')?.value ? Number(document.getElementById('price').value.replace(',', '.')) : null,
            totalPages: totalPagesValue ? Number(totalPagesValue) : null
        };

        const button = document.getElementById('saveBookButton');

        button.disabled = true;
        button.textContent = 'Salvando livro...';

        try {
            await Api.post('/books', book);

            this.showMessage(
                'bookSuccess',
                'Livro adicionado com sucesso! Redirecionando...'
            );

            document.getElementById('bookForm').reset();
            this.updateCoverPreview();

            setTimeout(() => {
                window.location.href = 'biblioteca.html';
            }, 1000);

        } catch (error) {
            this.showMessage('bookError', error.message);

        } finally {
            button.disabled = false;
            button.textContent = 'Adicionar à biblioteca';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    AdicionarLivro.init();
});