const EditarLivro = {
    bookId: null,
    reviewId: null,
    selectedRating: 0,
    debounceTimer: null,
    catalogItems: [],
    originalStatus: null,

    init() {
        Auth.requireAuth();

        const params = new URLSearchParams(window.location.search);
        this.bookId = params.get('id');
        document.getElementById('skipReviewButton')?.addEventListener('click', () => this.closeCompletionReview());
        document.getElementById('completionReviewModal')?.addEventListener('click', event => { if (event.target.id === 'completionReviewModal') this.closeCompletionReview(); });

        if (!this.bookId) {
            this.showError('Identificação do livro não encontrada.');
            document.getElementById('loadingBook').hidden = true;
            return;
        }

        document.getElementById('editBookForm')
            .addEventListener('submit', event => this.save(event));

        document.getElementById('deleteBookButton')
            .addEventListener('click', () => this.delete());

        this.bindReviewEvents();
        this.bindCatalogSearch();
        this.loadBook();
    },

    bindCatalogSearch() {
        document.getElementById('catalogQuery')
            ?.addEventListener('input', () => this.onCatalogInput());

        document.getElementById('coverUrl')
            ?.addEventListener('input', () => this.updateCoverPreview());

        document.getElementById('catalogResults')
            ?.addEventListener('click', event => {
                const item = event.target.closest('[data-catalog-index]');
                if (!item) return;
                this.selectCatalogResult(Number(item.dataset.catalogIndex));
            });
    },

    onCatalogInput() {
        const query = document.getElementById('catalogQuery').value.trim();
        clearTimeout(this.debounceTimer);

        if (query.length < 2) {
            this.hideCatalog();
            return;
        }

        this.setCatalogStatus('Buscando livros...', false);
        this.debounceTimer = setTimeout(() => this.searchCatalog(query), 400);
    },

    async searchCatalog(query) {
        try {
            const data = await Api.get(
                `/books/search?query=${encodeURIComponent(query)}&maxResults=8`
            );

            this.catalogItems = Array.isArray(data?.items) ? data.items : [];

            if (this.catalogItems.length === 0) {
                this.setCatalogStatus('Nenhum resultado encontrado.', false);
                document.getElementById('catalogResults').hidden = true;
                return;
            }

            this.renderCatalogResults();
            this.setCatalogStatus(
                `${this.catalogItems.length} resultado(s). Clique para aplicar capa e dados.`,
                false
            );
        } catch (error) {
            this.catalogItems = [];
            document.getElementById('catalogResults').hidden = true;
            this.setCatalogStatus(error.message || 'Erro na pesquisa.', true);
        }
    },

    renderCatalogResults() {
        const container = document.getElementById('catalogResults');
        const escape = (v) => String(v ?? '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');

        container.innerHTML = this.catalogItems.map((item, index) => {
            const cover = item.coverUrl
                ? `<img src="${escape(item.coverUrl)}" alt="" loading="lazy"
                        onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'catalog-cover-fallback',textContent:'📕'}))">`
                : `<div class="catalog-cover-fallback">📕</div>`;

            return `
                <button type="button" class="catalog-item" data-catalog-index="${index}">
                    <div class="catalog-cover">${cover}</div>
                    <div class="catalog-info">
                        <strong class="catalog-title">${escape(item.title)}</strong>
                        <span class="catalog-author">${escape(item.author)}</span>
                    </div>
                </button>
            `;
        }).join('');

        container.hidden = false;
    },

    selectCatalogResult(index) {
        const item = this.catalogItems[index];
        if (!item) return;

        // Preenche apenas campos vazios + sempre atualiza capa se houver
        const titleEl = document.getElementById('title');
        const authorEl = document.getElementById('author');
        const genreEl = document.getElementById('genre');
        const descEl = document.getElementById('description');
        const coverEl = document.getElementById('coverUrl');

        if (!titleEl.value.trim() && item.title) titleEl.value = item.title;
        if (!authorEl.value.trim() && item.author) authorEl.value = item.author;
        if (!genreEl.value.trim() && item.genre) genreEl.value = item.genre;
        if (!descEl.value.trim() && item.description) descEl.value = item.description;

        if (item.coverUrl) {
            coverEl.value = item.coverUrl;
            this.updateCoverPreview();
        }

        this.hideCatalog();
        document.getElementById('catalogQuery').value = '';
        this.showReviewMessage('success', 'Capa/dados aplicados. Lembre-se de salvar as alterações do livro.');
    },

    updateCoverPreview() {
        const url = document.getElementById('coverUrl')?.value.trim();
        const wrap = document.getElementById('coverPreviewWrap');
        const img = document.getElementById('coverPreview');
        if (!wrap || !img) return;

        if (!url) {
            wrap.hidden = true;
            img.removeAttribute('src');
            return;
        }

        img.src = url;
        img.onerror = () => { wrap.hidden = true; };
        img.onload = () => { wrap.hidden = false; };
        wrap.hidden = false;
    },

    setCatalogStatus(message, isError) {
        const el = document.getElementById('catalogStatus');
        if (!el) return;
        el.textContent = message;
        el.classList.toggle('is-error', !!isError);
        el.hidden = !message;
    },

    hideCatalog() {
        const results = document.getElementById('catalogResults');
        const status = document.getElementById('catalogStatus');
        if (results) {
            results.hidden = true;
            results.innerHTML = '';
        }
        if (status) status.hidden = true;
        this.catalogItems = [];
    },

    bindReviewEvents() {
        const stars = document.querySelectorAll('#starRating .star');

        stars.forEach(star => {
            star.addEventListener('click', () => {
                this.setRating(Number(star.dataset.value));
            });

            star.addEventListener('mouseenter', () => {
                this.highlightStars(Number(star.dataset.value));
            });
        });

        document.getElementById('starRating')
            .addEventListener('mouseleave', () => {
                this.highlightStars(this.selectedRating);
            });

        document.getElementById('reviewComment')
            .addEventListener('input', (event) => {
                document.getElementById('commentCount').textContent =
                    event.target.value.length;
            });

        document.getElementById('saveReviewButton')
            .addEventListener('click', () => this.saveReview());

        document.getElementById('deleteReviewButton')
            .addEventListener('click', () => this.deleteReview());
    },

    setRating(value) {
        this.selectedRating = value;
        document.getElementById('reviewRating').value = String(value);
        this.highlightStars(value);
    },

    highlightStars(value) {
        document.querySelectorAll('#starRating .star').forEach(star => {
            const starValue = Number(star.dataset.value);
            star.classList.toggle('active', starValue <= value);
        });
    },

    showError(message) {
        const element = document.getElementById('editError');
        element.textContent = message;
        element.classList.add('visible');
    },

    hideMessages() {
        ['editError', 'editSuccess'].forEach(id => {
            const element = document.getElementById(id);
            element.textContent = '';
            element.classList.remove('visible');
        });
    },

    showReviewMessage(type, message) {
        const error = document.getElementById('reviewError');
        const success = document.getElementById('reviewSuccess');

        error.classList.remove('visible');
        success.classList.remove('visible');
        error.textContent = '';
        success.textContent = '';

        if (type === 'error') {
            error.textContent = message;
            error.classList.add('visible');
        } else {
            success.textContent = message;
            success.classList.add('visible');
        }
    },

    hideReviewMessages() {
        ['reviewError', 'reviewSuccess'].forEach(id => {
            const element = document.getElementById(id);
            element.textContent = '';
            element.classList.remove('visible');
        });
    },

    async loadBook() {
        try {
            const book = await Api.get(`/books/${encodeURIComponent(this.bookId)}`);

            document.getElementById('title').value = book.title || '';
            document.getElementById('author').value = book.author || '';
            document.getElementById('genre').value = book.genre || '';
            document.getElementById('coverUrl').value = book.coverUrl || '';
            document.getElementById('description').value = book.description || '';
            document.getElementById('status').value = book.status || 'Quero ler';
            this.originalStatus = book.status || 'Quero ler';
            if (document.getElementById('price')) document.getElementById('price').value = book.price ?? '';

            const totalPagesEl = document.getElementById('totalPages');
            const currentPageEl = document.getElementById('currentPage');
            if (totalPagesEl) totalPagesEl.value = book.totalPages ?? '';
            if (currentPageEl) currentPageEl.value = book.currentPage ?? '';

            this.updateCoverPreview();

            document.getElementById('loadingBook').hidden = true;
            document.getElementById('editBookForm').hidden = false;

            document.getElementById('reviewSection').hidden = true;

        } catch (error) {
            document.getElementById('loadingBook').hidden = true;
            this.showError(error.message);
        }
    },

    async loadReview() {
        const loading = document.getElementById('reviewLoading');
        const formWrap = document.getElementById('reviewFormWrap');
        const deleteBtn = document.getElementById('deleteReviewButton');
        const saveBtn = document.getElementById('saveReviewButton');

        loading.hidden = false;
        formWrap.hidden = true;
        this.reviewId = null;
        this.setRating(0);
        document.getElementById('reviewComment').value = '';
        document.getElementById('commentCount').textContent = '0';
        deleteBtn.hidden = true;
        saveBtn.textContent = 'Salvar avaliação';

        try {
            const reviews = await Api.get(
                `/reviews/book/${encodeURIComponent(this.bookId)}`
            );

            const list = Array.isArray(reviews) ? reviews : [];
            const review = list[0] || null;

            if (review) {
                this.reviewId = review.id;
                this.setRating(review.rating || 0);
                document.getElementById('reviewComment').value =
                    review.comment || '';
                document.getElementById('commentCount').textContent =
                    String((review.comment || '').length);
                deleteBtn.hidden = false;
                saveBtn.textContent = 'Atualizar avaliação';
            }

            loading.hidden = true;
            formWrap.hidden = false;

        } catch (error) {
            loading.hidden = true;
            formWrap.hidden = false;
            this.showReviewMessage('error', error.message);
        }
    },

    async save(event) {
        event.preventDefault();
        this.hideMessages();


        const book = {
            title: document.getElementById('title').value.trim(),
            author: document.getElementById('author').value.trim(),
            genre: document.getElementById('genre').value.trim() || null,
            coverUrl: document.getElementById('coverUrl').value.trim() || null,
            description: document.getElementById('description').value.trim() || null,
            status: document.getElementById('status').value,
            price: document.getElementById('price')?.value ? Number(document.getElementById('price').value.replace(',', '.')) : null,
            totalPages: document.getElementById('totalPages')?.value
                ? Number(document.getElementById('totalPages').value)
                : null,
            currentPage: document.getElementById('currentPage')?.value
                ? Number(document.getElementById('currentPage').value)
                : null
        };

        if (!book.title || !book.author) {
            this.showError('Preencha o título e o autor.');
            return;
        }

        const button = document.getElementById('saveChangesButton');
        button.disabled = true;
        button.textContent = 'Salvando...';

        try {
            await Api.put(`/books/${encodeURIComponent(this.bookId)}`, book);

            if (this.originalStatus !== 'Concluído' && book.status === 'Concluído') {
                this.originalStatus = 'Concluído';
                document.getElementById('completionReviewModal')?.classList.add('open');
                document.getElementById('completionReviewModal')?.setAttribute('aria-hidden', 'false');
                document.getElementById('reviewSection').hidden = false;
                await this.loadReview();
                return;
            }

            const success = document.getElementById('editSuccess');
            success.textContent = 'Livro atualizado com sucesso!';
            success.classList.add('visible');
            setTimeout(() => { window.location.href = 'biblioteca.html'; }, 900);

        } catch (error) {
            this.showError(error.message);

        } finally {
            button.disabled = false;
            button.textContent = 'Salvar alterações';
        }
    },

    confirmDialog(title, message) {
        return new Promise(resolve => {
            let modal = document.getElementById('editConfirmModal');
            if (!modal) {
                modal = document.createElement('div'); modal.id = 'editConfirmModal'; modal.className = 'app-modal-backdrop';
                modal.innerHTML = `<section class="app-modal" role="dialog" aria-modal="true"><div class="app-modal-icon">!</div><h2 class="confirm-title"></h2><p class="confirm-message"></p><div class="app-modal-actions"><button type="button" class="secondary-button confirm-cancel">Cancelar</button><button type="button" class="primary-button danger-button confirm-ok">Confirmar</button></div></section>`;
                document.body.appendChild(modal);
            }
            modal.querySelector('.confirm-title').textContent = title; modal.querySelector('.confirm-message').textContent = message; modal.classList.add('open');
            const finish = value => { modal.classList.remove('open'); modal.querySelector('.confirm-cancel').onclick = null; modal.querySelector('.confirm-ok').onclick = null; resolve(value); };
            modal.querySelector('.confirm-cancel').onclick = () => finish(false); modal.querySelector('.confirm-ok').onclick = () => finish(true);
        });
    },

    async delete() {
        const confirmed = await this.confirmDialog('Excluir livro?', 'Tem certeza de que deseja excluir este livro? Essa ação não poderá ser desfeita.');

        if (!confirmed) return;

        this.hideMessages();

        const button = document.getElementById('deleteBookButton');
        button.disabled = true;
        button.textContent = 'Excluindo...';

        try {
            await Api.delete(`/books/${encodeURIComponent(this.bookId)}`);
            window.location.href = 'biblioteca.html';

        } catch (error) {
            this.showError(error.message);
            button.disabled = false;
            button.textContent = 'Excluir livro';
        }
    },

    async saveReview() {
        this.hideReviewMessages();

        const rating = this.selectedRating;
        const comment = document.getElementById('reviewComment').value.trim();

        if (!rating || rating < 1 || rating > 5) {
            this.showReviewMessage('error', 'Selecione uma nota de 1 a 5 estrelas.');
            return;
        }

        const button = document.getElementById('saveReviewButton');
        button.disabled = true;
        const originalText = button.textContent;
        button.textContent = 'Salvando...';

        try {
            if (this.reviewId) {
                await Api.put(`/reviews/${encodeURIComponent(this.reviewId)}`, {
                    rating,
                    comment: comment || null
                });
                this.showReviewMessage('success', 'Resenha salva!');
                button.textContent = 'Atualizar avaliação';
                setTimeout(() => this.closeCompletionReview(), 900);
            } else {
                const created = await Api.post('/reviews', {
                    bookId: this.bookId,
                    rating,
                    comment: comment || null
                });

                this.reviewId = created.id;
                document.getElementById('deleteReviewButton').hidden = false;
                button.textContent = 'Atualizar avaliação';
                this.showReviewMessage('success', 'Resenha salva!');
                setTimeout(() => this.closeCompletionReview(), 900);
            }

        } catch (error) {
            this.showReviewMessage('error', error.message);
            button.textContent = originalText;

        } finally {
            button.disabled = false;
        }
    },

    closeCompletionReview() {
        document.getElementById('completionReviewModal')?.classList.remove('open');
        document.getElementById('completionReviewModal')?.setAttribute('aria-hidden', 'true');
        window.location.href = 'biblioteca.html';
    },

    async deleteReview() {
        if (!this.reviewId) return;

        const confirmed = await this.confirmDialog('Excluir resenha?', 'Tem certeza de que deseja excluir esta avaliação?');

        if (!confirmed) return;

        this.hideReviewMessages();

        const button = document.getElementById('deleteReviewButton');
        button.disabled = true;

        try {
            await Api.delete(`/reviews/${encodeURIComponent(this.reviewId)}`);

            this.reviewId = null;
            this.setRating(0);
            document.getElementById('reviewComment').value = '';
            document.getElementById('commentCount').textContent = '0';
            button.hidden = true;
            document.getElementById('saveReviewButton').textContent =
                'Salvar avaliação';

            this.showReviewMessage('success', 'Avaliação excluída com sucesso.');

        } catch (error) {
            this.showReviewMessage('error', error.message);

        } finally {
            button.disabled = false;
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    EditarLivro.init();
});
