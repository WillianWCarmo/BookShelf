const Biblioteca = {
    books: [],
    stats: null,

    init() {
        Auth.requireAuth();

        this.bindEvents();
        this.applyInitialQuery();
        this.loadUser();
        this.loadBooks();
        this.loadStats();
    },

    bindEvents() {
        document.getElementById('logoutButton')
            ?.addEventListener('click', event => { event.preventDefault(); Auth.logout(); });

        document.getElementById('addBookButton')
            ?.addEventListener('click', () => {
                window.location.href = 'adicionar-livro.html';
            });

        document.getElementById('searchInput')
            ?.addEventListener('input', () => this.applyFilters());

        document.getElementById('statusFilter')
            ?.addEventListener('change', () => this.applyFilters());

        document.getElementById('genreFilter')
            ?.addEventListener('change', () => this.applyFilters());

        document.getElementById('sortFilter')
            ?.addEventListener('change', () => this.applyFilters());

        document.querySelectorAll('[data-filter-status]')
            .forEach(link => {
                link.addEventListener('click', event => {
                    event.preventDefault();

                    document.querySelectorAll('[data-filter-status]')
                        .forEach(l => l.classList.remove('active'));

                    link.classList.add('active');

                    const statusFilter = document.getElementById('statusFilter');
                    if (statusFilter) {
                        statusFilter.value = link.dataset.filterStatus || '';
                    }

                    this.applyFilters();
                });
            });

        document.getElementById('bookGrid')
            ?.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                const card = event.target.closest('[data-book-id]');
                if (!card) return;
                event.preventDefault();
                window.location.href = `editar-livro.html?id=${encodeURIComponent(card.dataset.bookId)}`;
            });

        document.getElementById('bookGrid')
            ?.addEventListener('click', event => {
                const card = event.target.closest('[data-book-id]');

                if (card) {
                    window.location.href =
                        `editar-livro.html?id=${encodeURIComponent(card.dataset.bookId)}`;
                }
            });
    },

    applyInitialQuery() {
        const params = new URLSearchParams(window.location.search);
        const status = params.get('status');
        if (!status) return;
        const select = document.getElementById('statusFilter');
        if (select) select.value = status;
    },

    loadUser() {
        const user = Auth.getCurrentUser();
        if (!user) return;

        const firstName = user.name?.split(' ')[0] || 'leitor';

        const welcome = document.getElementById('welcomeMessage');
        if (welcome) {
            welcome.textContent = `Olá, ${firstName}! Continue sua jornada de leitura.`;
        }

        const avatar = document.getElementById('userAvatar');
        if (avatar) {
            avatar.textContent = firstName.charAt(0).toUpperCase();
        }
    },

    async loadBooks() {
        const grid = document.getElementById('bookGrid');

        try {
            const response = await Api.get('/books');

            this.books = Array.isArray(response)
                ? response
                : response?.books || [];

            this.populateGenreFilter();
            this.updateStatisticsFromBooks();
            this.applyFilters();

        } catch (error) {
            if (grid) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">⚠️</div>
                        <h3>Não foi possível carregar seus livros</h3>
                        <p>${this.escapeHtml(error.message)}</p>
                    </div>
                `;
            }
        }
    },

    async loadStats() {
        try {
            this.stats = await Api.get('/books/stats');
            this.renderStats();
        } catch {
            // stats são opcionais; fallback já existe em updateStatisticsFromBooks
        }
    },

    renderStats() {
        if (!this.stats) return;

        const set = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        set('totalBooks', this.stats.total ?? 0);
        set('readingBooks', this.stats.reading ?? 0);
        set('completedBooks', this.stats.completed ?? 0);
        set('wantToReadBooks', this.stats.wantToRead ?? 0);
        set('averageRating', this.stats.averageRating ?? '–');
        set('pagesRead', this.stats.pagesRead ?? 0);
    },

    updateStatisticsFromBooks() {
        const set = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        set('totalBooks', this.books.length);
        set('readingBooks', this.books.filter(b => b.status === 'Lendo').length);
        set('completedBooks', this.books.filter(b => b.status === 'Concluído').length);
        set('wantToReadBooks', this.books.filter(b => b.status === 'Quero ler').length);

        const rated = this.books.filter(b => b.rating);
        if (rated.length) {
            const avg = (rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1);
            set('averageRating', avg);
        }
    },

    populateGenreFilter() {
        const select = document.getElementById('genreFilter');
        if (!select) return;

        const genres = [...new Set(
            this.books
                .map(b => b.genre)
                .filter(g => g && g.trim())
        )].sort((a, b) => a.localeCompare(b));

        const current = select.value;

        select.innerHTML = '<option value="">Todos os gêneros</option>' +
            genres.map(g => `<option value="${this.escapeHtml(g)}">${this.escapeHtml(g)}</option>`).join('');

        select.value = current;
    },

    applyFilters() {
        const search = (document.getElementById('searchInput')?.value || '')
            .trim().toLowerCase();

        const status = document.getElementById('statusFilter')?.value || '';
        const genre = document.getElementById('genreFilter')?.value || '';
        const sortBy = document.getElementById('sortFilter')?.value || 'createdAt';

        let filtered = this.books.filter(book => {
            const matchesSearch =
                !search ||
                (book.title || '').toLowerCase().includes(search) ||
                (book.author || '').toLowerCase().includes(search);

            const matchesStatus = !status || book.status === status;
            const matchesGenre = !genre || book.genre === genre;

            return matchesSearch && matchesStatus && matchesGenre;
        });

        filtered.sort((a, b) => {
            if (sortBy === 'title') {
                return (a.title || '').localeCompare(b.title || '');
            }
            if (sortBy === 'author') {
                return (a.author || '').localeCompare(b.author || '');
            }
            if (sortBy === 'rating') {
                return (b.rating || 0) - (a.rating || 0);
            }
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

        this.renderBooks(filtered);
    },

    getProgressPercent(book) {
        if (!book.totalPages || book.totalPages <= 0 || book.currentPage == null) {
            return null;
        }
        return Math.min(100, Math.max(0, Math.round((book.currentPage / book.totalPages) * 100)));
    },

    renderStars(rating) {
        if (!rating) return '<span class="book-rating empty">Sem nota</span>';

        const full = Math.round(rating);
        let html = '<span class="book-rating" title="' + rating + ' de 5">';
        for (let i = 1; i <= 5; i++) {
            html += i <= full ? '★' : '☆';
        }
        html += '</span>';
        return html;
    },

    statusClass(status) {
        const map = {
            'Quero ler': 'status-want',
            'Lendo': 'status-reading',
            'Concluído': 'status-done',
            'Pausado': 'status-paused',
            'Abandonado': 'status-abandoned'
        };
        return map[status] || 'status-want';
    },

    renderBooks(books) {
        const grid = document.getElementById('bookGrid');
        if (!grid) return;

        if (books.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📖</div>
                    <h3>Nenhum livro encontrado</h3>
                    <p>Adicione um livro ou tente alterar os filtros.</p>
                    <button type="button" class="primary-button empty-action" id="emptyAddBook">
                        Adicionar livro
                    </button>
                </div>
            `;

            document.getElementById('emptyAddBook')
                ?.addEventListener('click', () => {
                    window.location.href = 'adicionar-livro.html';
                });

            return;
        }

        grid.innerHTML = books.map(book => {
            const coverHtml = book.coverUrl
                ? `<img src="${this.escapeHtml(book.coverUrl)}"
                        alt="Capa de ${this.escapeHtml(book.title)}"
                        loading="lazy"
                        onerror="Biblioteca.handleCoverError(this)">`
                : `<div class="book-cover-fallback"><span>📕</span></div>`;

            const progress = this.getProgressPercent(book);
            const progressBar = progress != null
                ? `<div class="book-progress">
                        <div class="book-progress-bar">
                            <div class="book-progress-fill" style="width:${progress}%"></div>
                        </div>
                        <span class="book-progress-label">${progress}%</span>
                   </div>`
                : '';

            const genre = book.genre
                ? `<span class="book-genre">${this.escapeHtml(book.genre)}</span>`
                : '';

            return `
                <article class="book-card"
                         data-book-id="${this.escapeHtml(book.id)}"
                         tabindex="0"
                         role="button"
                         aria-label="Ver detalhes de ${this.escapeHtml(book.title)}">

                    <div class="book-cover">
                        ${coverHtml}
                    </div>

                    <div class="book-info">
                        <h3 class="book-title" title="${this.escapeHtml(book.title)}">
                            ${this.escapeHtml(book.title)}
                        </h3>

                        <p class="book-author">
                            ${this.escapeHtml(book.author)}
                        </p>

                        <div class="book-meta">
                            <span class="book-status ${this.statusClass(book.status)}">
                                ${this.escapeHtml(book.status || 'Quero ler')}
                            </span>
                            ${genre}
                        </div>

                        ${this.renderStars(book.rating)}
                        ${progressBar}
                    </div>
                </article>
            `;
        }).join('');
    },

    handleCoverError(img) {
        const fallback = document.createElement('div');
        fallback.className = 'book-cover-fallback';
        fallback.innerHTML = '<span>📕</span>';
        img.replaceWith(fallback);
    },

    escapeHtml(value) {
        return String(value ?? '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }
};

document.addEventListener('DOMContentLoaded', () => Biblioteca.init());
