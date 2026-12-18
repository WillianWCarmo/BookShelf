const Biblioteca = {
    books: [],
    stats: null,
    selectedBookId: null,
    catalogSearchTimer: null,
    catalogSearchController: null,
    calendarYear: new Date().getFullYear(),
    calendarMonth: new Date().getMonth() + 1,
    selectedDiaryDate: null,
    calendarSessions: [],
    editingActivityId: null,

    init() {
        Auth.requireAuth();

        this.bindEvents();
        this.applyInitialQuery();
        this.loadUser();
        this.loadBooks();
        this.loadStats();
        this.loadReadingDashboard();
        this.bindNewFeatures();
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
        const globalSearch = document.getElementById('globalSearchInput');
        globalSearch?.addEventListener('input', event => {
            clearTimeout(this.catalogSearchTimer);
            const query = event.target.value.trim();
            const panel = document.getElementById('catalogSearchResults');
            if (query.length < 2) { if (panel) panel.hidden = true; return; }
            this.positionCatalogPanel();
            this.catalogSearchTimer = setTimeout(() => this.searchCatalog(query), 350);
        });
        document.getElementById('closeCatalogSearch')?.addEventListener('click', () => this.closeCatalogSearch());
        document.addEventListener('pointerdown', event => {
            const panel = document.getElementById('catalogSearchResults');
            if (panel && !panel.hidden && !event.target.closest('.dashboard-search') && !event.target.closest('#catalogSearchResults')) this.closeCatalogSearch();
        });
        window.addEventListener('resize', () => this.positionCatalogPanel());
        window.addEventListener('scroll', () => this.positionCatalogPanel(), true);
        document.getElementById('appModalClose')?.addEventListener('click', () => this.closeAppModal());
        document.getElementById('appModal')?.addEventListener('click', e => { if (e.target.id === 'appModal') this.closeAppModal(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.closeAppModal(); this.closeCatalogSearch(); } });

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
                this.openBookDetails(card.dataset.bookId);
            });

        document.getElementById('bookGrid')
            ?.addEventListener('click', event => {
                const card = event.target.closest('[data-book-id]');
                if (card) this.openBookDetails(card.dataset.bookId);
            });

        const closeModal = () => this.closeBookDetails();
        document.getElementById('closeBookDetail')?.addEventListener('click', closeModal);
        document.getElementById('closeBookDetailFooter')?.addEventListener('click', closeModal);
        document.getElementById('bookDetailBackdrop')?.addEventListener('click', event => {
            if (event.target.id === 'bookDetailBackdrop') closeModal();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeModal();
        });
        document.getElementById('editBookFromDetail')?.addEventListener('click', () => {
            if (this.selectedBookId) window.location.href = `editar-livro.html?id=${encodeURIComponent(this.selectedBookId)}`;
        });
        document.getElementById('toggleFavoriteFromDetail')?.addEventListener('click', () => this.toggleBookFlag('IsFavorite'));
        document.getElementById('toggleWishlistFromDetail')?.addEventListener('click', () => this.toggleBookFlag('IsWishlist'));
        document.getElementById('deleteBookFromDetail')?.addEventListener('click', () => this.deleteSelectedBook());
    },

    applyInitialQuery() {
        const params = new URLSearchParams(window.location.search);
        const status = params.get('status');
        if (status) { const select = document.getElementById('statusFilter'); if (select) select.value = status; }
        const requestedView = (window.location.hash || '').replace('#','');
        this.switchView(['dashboard','library','diary','goals','collection','wishlist','favorites'].includes(requestedView) ? requestedView : 'dashboard');
    },

    loadUser() {
        const user = Auth.getCurrentUser();
        if (!user) return;

        const firstName = user.name?.split(' ')[0] || 'leitor';

        const welcome = document.getElementById('welcomeMessage');
        if (welcome) welcome.textContent = `Olá, ${firstName}! Continue sua jornada de leitura.`;
        const greeting = document.getElementById('dashboardGreeting');
        if (greeting) greeting.textContent = `Olá, ${firstName}! Boas leituras hoje.`;
        const date = document.getElementById('dashboardDate');
        if (date) date.textContent = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(new Date());

        const nameLabel = document.getElementById('topUserName'); if (nameLabel) nameLabel.textContent = user.name || 'Leitor BookShelf';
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
            this.renderFeaturedReading();
            this.applyFilters();
            this.renderCollection();
            this.renderSpecialList('wishlistList', b => b.isWishlist);
            this.renderSpecialList('favoritesList', b => b.isFavorite);
            this.loadReadingDashboard();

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

    renderFeaturedReading() {
        const grid = document.getElementById('featuredBooksGrid');
        if (!grid) return;
        const books = this.books.filter(item => item.status === 'Lendo').slice(0, 3);
        if (!books.length) {
            grid.innerHTML = `<p class="feature-empty">Nenhuma leitura em andamento. Adicione um livro e marque o status como “Lendo”.</p>`;
            return;
        }
        grid.innerHTML = books.map(book => {
            const percent = this.getProgressPercent(book) ?? 0;
            const cover = book.coverUrl
                ? `<img src="${this.escapeHtml(book.coverUrl)}" alt="Capa de ${this.escapeHtml(book.title)}">`
                : `<div class="feature-placeholder"><i data-lucide="book-open"></i></div>`;
            return `<article class="featured-book-card" data-feature-book="${this.escapeHtml(book.id)}">
                <div class="featured-book-cover">${cover}</div>
                <div class="featured-book-info"><h3>${this.escapeHtml(book.title)}</h3><p>${this.escapeHtml(book.author || 'Autor não informado')}</p>
                <div class="featured-progress-track"><span style="width:${percent}%"></span></div><small>${percent}% · ${book.currentPage || 0} de ${book.totalPages || '?'} páginas</small>
                <button type="button" class="secondary-button" data-feature-open="${this.escapeHtml(book.id)}">Ver detalhes</button></div></article>`;
        }).join('');
        grid.querySelectorAll('[data-feature-open]').forEach(button => button.addEventListener('click', () => this.openBookDetails(button.dataset.featureOpen)));
        if (window.lucide) window.lucide.createIcons();
    },

    positionCatalogPanel() {
        const input = document.getElementById('globalSearchInput');
        const panel = document.getElementById('catalogSearchResults');
        if (!input || !panel || panel.hidden) return;
        const rect = input.getBoundingClientRect();
        panel.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - Math.min(560, window.innerWidth - 24) - 12))}px`;
        panel.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 180)}px`;
        panel.style.width = `${Math.min(560, window.innerWidth - 24, Math.max(rect.width, 420))}px`;
    },

    closeCatalogSearch() {
        const panel = document.getElementById('catalogSearchResults');
        if (panel) panel.hidden = true;
    },

    openBookDetails(bookId) {
        const book = this.books.find(item => String(item.id) === String(bookId));
        if (!book) return;
        this.selectedBookId = book.id;
        const cover = document.getElementById('detailBookCover');
        if (book.coverUrl) cover.outerHTML = `<img id="detailBookCover" src="${this.escapeHtml(book.coverUrl)}" alt="Capa de ${this.escapeHtml(book.title)}">`;
        else cover.outerHTML = `<div id="detailBookCover" class="book-detail-cover-placeholder">📖</div>`;
        document.getElementById('detailBookTitle').textContent = book.title || 'Sem título';
        document.getElementById('detailBookAuthor').textContent = book.author || 'Autor não informado';
        const progress = this.getProgressPercent(book);
        document.getElementById('detailBookMeta').textContent = [book.genre, book.status, book.rating ? `${book.rating}/5 estrelas` : null, progress !== null ? `${progress}% concluído` : null].filter(Boolean).join(' • ');
        document.getElementById('detailBookDescription').textContent = (book.description || 'Nenhuma descrição cadastrada para este livro.') + (book.price != null ? `\n\nPreço da coleção: ${this.money(book.price)}` : '');
        const fav = document.getElementById('toggleFavoriteFromDetail'); if (fav) fav.textContent = book.isFavorite ? '★ Favorito' : '☆ Favoritar';
        const wish = document.getElementById('toggleWishlistFromDetail'); if (wish) wish.textContent = book.isWishlist ? '♥ Na lista de desejos' : '♡ Lista de desejos';
        const modal = document.getElementById('bookDetailBackdrop');
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        document.getElementById('closeBookDetail')?.focus();
    },

    closeBookDetails() {
        const modal = document.getElementById('bookDetailBackdrop');
        if (!modal) return;
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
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
        set('readingBooks', `${this.stats.reading ?? 0} em andamento`);
        set('completedBooks', `${this.stats.completed ?? 0} livros concluídos`);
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
        set('completedBooks', `${this.books.filter(b => b.status === 'Concluído').length} livros concluídos`);
        const pages = this.books.reduce((sum, b) => sum + (b.status === 'Concluído' ? (b.totalPages || 0) : (b.status === 'Lendo' ? (b.currentPage || 0) : 0)), 0);
        set('pagesRead', pages.toLocaleString('pt-BR'));
        set('readingBooks', `${this.books.filter(b => b.status === 'Lendo').length} em andamento`);

        const rated = this.books.filter(b => b.rating);
        if (rated.length) {
            const avg = (rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1);
            set('averageRating', avg);
        } else {
            set('averageRating', '—');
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
        const search = (document.getElementById('searchInput')?.value || document.getElementById('globalSearchInput')?.value || '')
            .trim().toLocaleLowerCase('pt-BR');

        const status = document.getElementById('statusFilter')?.value || '';
        const genre = document.getElementById('genreFilter')?.value || '';
        const sortBy = document.getElementById('sortFilter')?.value || 'createdAt';

        let filtered = this.books.filter(book => {
            const matchesSearch =
                !search ||
                (book.title || '').toLowerCase().includes(search) ||
                (book.author || '').toLocaleLowerCase('pt-BR').includes(search) ||
                (book.genre || '').toLocaleLowerCase('pt-BR').includes(search);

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

    bindNewFeatures() {
        document.querySelectorAll('[data-view]').forEach(link => link.addEventListener('click', event => {
            event.preventDefault(); this.switchView(link.dataset.view);
        }));
        document.getElementById('registerReadingButton')?.addEventListener('click', () => this.openReadingModal());
        document.getElementById('closeReadingModal')?.addEventListener('click', () => this.closeReadingModal());
        document.getElementById('cancelReading')?.addEventListener('click', () => this.closeReadingModal());
        document.getElementById('readingModal')?.addEventListener('click', e => { if (e.target.id === 'readingModal') this.closeReadingModal(); });
        document.getElementById('readingForm')?.addEventListener('submit', e => this.saveReadingActivity(e));
        document.getElementById('diaryAddSession')?.addEventListener('click', () => this.openReadingModal());
        document.getElementById('calendarPrevious')?.addEventListener('click', () => this.changeCalendarMonth(-1));
        document.getElementById('calendarNext')?.addEventListener('click', () => this.changeCalendarMonth(1));
        document.getElementById('readingCalendarGrid')?.addEventListener('click', e => {
            const day = e.target.closest('[data-calendar-date]');
            if (day) { this.selectedDiaryDate = day.dataset.calendarDate; this.renderDiarySessions(); this.renderCalendarGrid(); }
        });
        document.getElementById('diarySessionsList')?.addEventListener('click', e => {
            const edit = e.target.closest('[data-edit-session]');
            const remove = e.target.closest('[data-delete-session]');
            if (edit) this.editReadingActivity(edit.dataset.editSession);
            if (remove) this.deleteReadingActivity(remove.dataset.deleteSession);
        });
        document.getElementById('saveGoalsButton')?.addEventListener('click', () => this.saveGoals());
        ['collectionList','wishlistList','favoritesList'].forEach(id => document.getElementById(id)?.addEventListener('click', e => {
            const card = e.target.closest('[data-book-id]'); if (card) this.openBookDetails(card.dataset.bookId);
            const priceButton = e.target.closest('[data-price-book]'); if (priceButton) { e.stopPropagation(); this.changeBookPrice(priceButton.dataset.priceBook); }
        }));
    },

    switchView(view) {
        const isDashboard = view === 'dashboard' || view === 'library';
        
        const feature = document.getElementById('featuredReading');
        const extras = document.getElementById('extraViews');
        const librarySection = document.getElementById('bookGrid')?.closest('section');
        const stats = document.querySelector('.dashboard-stats');
        const panels = document.querySelector('.dashboard-extras');
        [feature, stats, panels].forEach(el => { if (el) el.hidden = !isDashboard; });
        if (librarySection) librarySection.hidden = view !== 'library';
        if (extras) extras.hidden = isDashboard;
        document.querySelectorAll('.app-view').forEach(el => el.hidden = el.id !== `view-${view}`);
        document.querySelectorAll('[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === view));

        if (view === 'collection') this.renderCollection();
        if (view === 'wishlist') this.renderSpecialList('wishlistList', b => b.isWishlist);
        if (view === 'favorites') this.renderSpecialList('favoritesList', b => b.isFavorite);
        if (view === 'goals') this.loadReadingDashboard();
        if (view === 'diary') this.loadReadingCalendar();
        window.location.hash = view;
    },

    async loadReadingDashboard() {
        try {
            const data = await Api.get('/reading/dashboard');
            this.readingData = data;
            const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
            set('streakPill', `🔥 ${data.currentStreak || 0} dias seguidos`);
            set('sidebarStreak', `${data.currentStreak || 0} dias seguidos`);
            set('streakValue', `${data.currentStreak || 0} dias`);
            set('streakHint', `Sua melhor sequência é de ${data.bestStreak || 0} dias.`);
            set('statBestStreak', `${data.bestStreak || 0} dias`);
            set('statPages', (data.totalPagesRead || 0).toLocaleString('pt-BR'));
            const goal = data.goal || {};
            const dailyTarget = Number(goal.dailyPagesTarget) || 20;
            const monthlyTarget = Number(goal.monthlyPagesTarget) || 600;
            set('goalDailyProgress', `${data.todayPages || 0} / ${dailyTarget} páginas`);
            set('goalMonthlyProgress', `${data.monthPages || 0} / ${monthlyTarget} páginas`);
            const dailyBar = document.getElementById('dailyGoalBar'); if (dailyBar) dailyBar.style.width = `${Math.min(100, (data.todayPages || 0) / dailyTarget * 100)}%`;
            const monthlyBar = document.getElementById('monthlyGoalBar'); if (monthlyBar) monthlyBar.style.width = `${Math.min(100, (data.monthPages || 0) / monthlyTarget * 100)}%`;
            ['annualBooksTarget','dailyPagesTarget','monthlyPagesTarget'].forEach((id, i) => { const el = document.getElementById(id); const value = [goal.annualBooksTarget,goal.dailyPagesTarget,goal.monthlyPagesTarget][i]; if (el && value) el.value = value; });
            const completed = this.books.filter(b => b.status === 'Concluído').length;
            set('statCompleted', completed);
            set('goalBooksProgress', `${data.annualBooksRead || 0} / ${goal.annualBooksTarget || 12}`);
            set('sidebarGoalCount', `${data.annualBooksRead || 0} de ${goal.annualBooksTarget || 12} livros`);
            const sideBar = document.getElementById('sidebarGoalBar'); if (sideBar) sideBar.style.width = `${Math.min(100, (data.annualBooksRead || 0) / (goal.annualBooksTarget || 12) * 100)}%`;
            const bar = document.getElementById('annualGoalBar'); if (bar) bar.style.width = `${Math.min(100, (data.annualBooksRead || 0) / (goal.annualBooksTarget || 12) * 100)}%`;
            this.renderActivityCalendar(data.recentActivities || []);
        } catch (error) { console.warn('Não foi possível carregar o acompanhamento de leitura.', error); }
    },

    renderActivityCalendar(activities) {
        const host = document.getElementById('activityCalendar'); if (!host) return;
        const map = new Map();
        activities.forEach(a => { const key = String(a.date).slice(0,10); map.set(key, (map.get(key) || 0) + a.pagesRead); });
        const days = Array.from({length: 35}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (34-i)); const key = this.localDateKey(d); return `<span title="${key}: ${map.get(key) || 0} páginas" class="activity-day ${map.has(key) ? 'has-activity' : ''}"></span>`; });
        host.innerHTML = days.join('');
    },

    localDateKey(date) {
        return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    },

    async loadReadingCalendar() {
        try {
            const data = await Api.get(`/reading/calendar?year=${this.calendarYear}&month=${this.calendarMonth}`);
            this.calendarSessions = data.sessions || [];
            const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(this.calendarYear, this.calendarMonth - 1, 1));
            const title = document.getElementById('calendarMonthTitle'); if (title) title.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
            if (!this.selectedDiaryDate || !this.selectedDiaryDate.startsWith(`${this.calendarYear}-${String(this.calendarMonth).padStart(2,'0')}`)) {
                const today = this.localDateKey(new Date());
                this.selectedDiaryDate = today.startsWith(`${this.calendarYear}-${String(this.calendarMonth).padStart(2,'0')}`) ? today : `${this.calendarYear}-${String(this.calendarMonth).padStart(2,'0')}-01`;
            }
            this.renderCalendarGrid(); this.renderDiarySessions();
        } catch (error) {
            const host = document.getElementById('diarySessionsList');
            if (host) host.innerHTML = `<p class="empty-state">${this.escapeHtml(error.message || 'Não foi possível carregar o calendário.')}</p>`;
        }
    },

    changeCalendarMonth(offset) {
        const date = new Date(this.calendarYear, this.calendarMonth - 1 + offset, 1);
        this.calendarYear = date.getFullYear(); this.calendarMonth = date.getMonth() + 1;
        this.selectedDiaryDate = null; this.loadReadingCalendar();
    },

    renderCalendarGrid() {
        const host = document.getElementById('readingCalendarGrid'); if (!host) return;
        const first = new Date(this.calendarYear, this.calendarMonth - 1, 1);
        const offset = (first.getDay() + 6) % 7;
        const daysInMonth = new Date(this.calendarYear, this.calendarMonth, 0).getDate();
        const totals = new Map();
        this.calendarSessions.forEach(session => { const key = String(session.date).slice(0,10); totals.set(key, (totals.get(key) || 0) + session.pagesRead); });
        const cells = [];
        for (let i = 0; i < offset; i++) cells.push('<span class="calendar-day calendar-day-empty" aria-hidden="true"></span>');
        for (let day = 1; day <= daysInMonth; day++) {
            const key = `${this.calendarYear}-${String(this.calendarMonth).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
            const pages = totals.get(key) || 0;
            cells.push(`<button type="button" class="calendar-day ${pages ? 'has-reading' : ''} ${key === this.selectedDiaryDate ? 'is-selected' : ''}" data-calendar-date="${key}" title="${pages} páginas lidas">${day}${pages ? `<small>${pages} pág.</small>` : ''}</button>`);
        }
        host.innerHTML = cells.join('');
    },

    renderDiarySessions() {
        const host = document.getElementById('diarySessionsList'); if (!host || !this.selectedDiaryDate) return;
        const sessions = this.calendarSessions.filter(a => String(a.date).slice(0,10) === this.selectedDiaryDate);
        const heading = document.getElementById('selectedDayTitle'); if (heading) heading.textContent = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${this.selectedDiaryDate}T12:00:00Z`));
        const pages = sessions.reduce((sum, a) => sum + a.pagesRead, 0);
        const summary = document.getElementById('selectedDaySummary'); if (summary) summary.textContent = `${sessions.length} ${sessions.length === 1 ? 'sessão' : 'sessões'} · ${pages} ${pages === 1 ? 'página lida' : 'páginas lidas'}`;
        if (!sessions.length) { host.innerHTML = '<p class="empty-state">Nenhuma leitura registrada neste dia.</p>'; return; }
        host.innerHTML = sessions.map(a => `<article class="diary-session-card"><div class="diary-session-main"><strong>${this.escapeHtml(a.bookTitle || (a.bookId ? 'Livro da biblioteca' : 'Leitura geral'))}</strong><span>${a.pagesRead} páginas${a.durationMinutes ? ` · ${a.durationMinutes} min` : ''}</span>${a.notes ? `<p>${this.escapeHtml(a.notes)}</p>` : ''}${a.isLegacy ? '<small class="legacy-session-note">Registro do histórico anterior</small>' : ''}</div><div class="diary-session-actions">${a.isLegacy ? '' : `<button type="button" class="secondary-button" data-edit-session="${this.escapeHtml(a.id)}">Editar</button><button type="button" class="secondary-button danger-button" data-delete-session="${this.escapeHtml(a.id)}">Excluir</button>`}</div></article>`).join('');
    },

    openReadingModal(activity = null) {
        this.editingActivityId = activity?.id || null;
        const select = document.getElementById('activityBookId');
        if (select) select.innerHTML = '<option value="">Leitura geral</option>' + this.books.filter(b => b.status === 'Lendo' || String(b.id) === String(activity?.bookId)).map(b => `<option value="${this.escapeHtml(b.id)}">${this.escapeHtml(b.title)}</option>`).join('');
        if (select) select.value = activity?.bookId || '';
        document.getElementById('activityPages').value = activity?.pagesRead ?? '';
        document.getElementById('activityDate').value = activity ? String(activity.date).slice(0,10) : (window.location.hash === '#diary' && this.selectedDiaryDate ? this.selectedDiaryDate : this.localDateKey(new Date()));
        document.getElementById('activityDuration').value = activity?.durationMinutes ?? '';
        document.getElementById('activityNotes').value = activity?.notes || '';
        document.getElementById('readingModalTitle').textContent = activity ? 'Editar sessão' : 'Registrar leitura';
        document.getElementById('readingSubmitButton').textContent = activity ? 'Salvar alterações' : 'Registrar sessão';
        document.getElementById('readingModal')?.classList.add('open');
        document.getElementById('readingModal')?.setAttribute('aria-hidden','false');
    },
    closeReadingModal() { document.getElementById('readingModal')?.classList.remove('open'); document.getElementById('readingModal')?.setAttribute('aria-hidden','true'); this.editingActivityId = null; },
    async saveReadingActivity(event) {
        event.preventDefault();
        const body = {
            pagesRead: Number(document.getElementById('activityPages').value),
            bookId: document.getElementById('activityBookId').value || null,
            activityDate: document.getElementById('activityDate').value,
            durationMinutes: document.getElementById('activityDuration').value ? Number(document.getElementById('activityDuration').value) : null,
            notes: document.getElementById('activityNotes').value.trim() || null
        };
        const wasEditing = Boolean(this.editingActivityId);
        try {
            if (this.editingActivityId) await Api.put(`/reading/activity/${this.editingActivityId}`, body);
            else await Api.post('/reading/activity', body);
            this.closeReadingModal(); event.target.reset();
            await this.loadBooks(); await this.loadReadingDashboard(); await this.loadReadingCalendar();
            this.toast(wasEditing ? 'Sessão atualizada!' : 'Sessão registrada!');
        } catch (error) { this.toast(error.message,'error'); }
    },
    editReadingActivity(id) {
        const activity = this.calendarSessions.find(a => String(a.id) === String(id));
        if (activity) this.openReadingModal(activity);
    },
    async deleteReadingActivity(id) {
        if (!window.confirm('Deseja excluir esta sessão? O progresso do livro será ajustado.')) return;
        try {
            await Api.delete(`/reading/activity/${id}`);
            await this.loadBooks(); await this.loadReadingDashboard(); await this.loadReadingCalendar();
            this.toast('Sessão excluída.');
        } catch (error) { this.toast(error.message, 'error'); }
    },

    async saveGoals() {
        const fields = ['annualBooksTarget','dailyPagesTarget','monthlyPagesTarget'];
        const values = fields.map(id => Number(document.getElementById(id)?.value));
        if (values.some(value => !Number.isInteger(value) || value <= 0)) { this.toast('Preencha todas as metas com números inteiros maiores que zero.','error'); return; }
        const body = { annualBooksTarget: values[0], dailyPagesTarget: values[1], monthlyPagesTarget: values[2] };
        const button = document.getElementById('saveGoalsButton');
        try { button.disabled = true; button.textContent = 'Salvando...'; await Api.put('/reading/goals', body); await this.loadReadingDashboard(); this.toast('Metas atualizadas! Seu progresso já foi recalculado.'); } catch (error) { this.toast(error.message || 'Não foi possível salvar suas metas.','error'); } finally { button.disabled = false; button.textContent = 'Salvar metas'; }
    },
    money(value) { return Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); },
    renderCollection() {
        const priced = this.books.filter(b => b.price !== null && b.price !== undefined && b.price !== '');
        const total = priced.reduce((sum,b) => sum + Number(b.price),0);
        const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
        set('collectionTotal',this.money(total)); set('collectionPriced',priced.length);
        const host=document.getElementById('collectionList'); if(!host)return;
        host.innerHTML=this.books.map(b=>`<article class="collection-row" data-book-id="${this.escapeHtml(b.id)}"><div class="collection-book">${b.coverUrl?`<img src="${this.escapeHtml(b.coverUrl)}" alt="">`:'<span>📚</span>'}<div><strong>${this.escapeHtml(b.title)}</strong><small>${this.escapeHtml(b.author)}</small></div></div><strong>${b.price==null?'Não informado':this.money(b.price)}</strong><button class="secondary-button" data-price-book="${this.escapeHtml(b.id)}">${b.price==null?'Adicionar preço':'Alterar preço'}</button></article>`).join('') || '<p class="empty-state">Sua coleção ainda está vazia.</p>';
    },
    async changeBookPrice(id) {
        const b=this.books.find(x=>String(x.id)===String(id)); if(!b)return;
        this.openAppModal({title:'Preço do livro', message:`Informe o valor de “${b.title}”. Deixe vazio para remover o preço.`, fields:[{id:'modalBookPrice',label:'Preço em reais',type:'number',step:'0.01',min:'0',value:b.price ?? ''}], confirmText:'Salvar preço', onConfirm:async()=>{const raw=document.getElementById('modalBookPrice').value.trim();const price=raw===''?null:Number(raw.replace(',','.'));if(price!==null&&(!Number.isFinite(price)||price<0)){this.toast('Informe um preço válido.','error');return false;}await this.updateBook(b,{price});this.renderCollection();return true;}});
    },
    renderSpecialList(hostId, predicate) {
        const host=document.getElementById(hostId); if(!host)return; const items=this.books.filter(predicate);
        host.innerHTML=items.length?items.map(b=>`<article class="book-card" data-book-id="${this.escapeHtml(b.id)}"><div class="book-cover">${b.coverUrl?`<img src="${this.escapeHtml(b.coverUrl)}" alt="">`:'📖'}</div><div class="book-info"><h3 class="book-title">${this.escapeHtml(b.title)}</h3><p class="book-author">${this.escapeHtml(b.author)}</p><span class="book-status">${this.escapeHtml(b.status)}</span></div></article>`).join(''):'<p class="empty-state">Nenhum livro nesta lista ainda.</p>';
    },
    async updateBook(book, changes) {
        const payload={title:book.title,author:book.author,description:book.description,coverUrl:book.coverUrl,genre:book.genre,status:book.status,rating:book.rating,totalPages:book.totalPages,currentPage:book.currentPage,startedAt:book.startedAt,finishedAt:book.finishedAt,price:book.price,isFavorite:book.isFavorite,isWishlist:book.isWishlist,...changes};
        try { await Api.put(`/books/${book.id}`,payload); Object.assign(book,changes); this.renderSpecialList('wishlistList',b=>b.isWishlist); this.renderSpecialList('favoritesList',b=>b.isFavorite); this.renderCollection(); }
        catch(error){this.toast(error.message,'error');}
    },
    async toggleBookFlag(flag) {
        const b=this.books.find(x=>String(x.id)===String(this.selectedBookId)); if(!b)return;
        const key=flag==='IsFavorite'?'isFavorite':'isWishlist'; await this.updateBook(b,{[key]:!b[key]});
        const button=document.getElementById(flag==='IsFavorite'?'toggleFavoriteFromDetail':'toggleWishlistFromDetail'); if(button)button.textContent=b[key]?(flag==='IsFavorite'?'★ Favorito':'♥ Na lista de desejos'):(flag==='IsFavorite'?'☆ Favoritar':'♡ Lista de desejos');
    },
    async deleteSelectedBook() {
        const b=this.books.find(x=>String(x.id)===String(this.selectedBookId)); if(!b)return;
        this.openAppModal({title:'Excluir livro?',message:`Tem certeza de que deseja remover “${b.title}” da sua biblioteca? Esta ação não poderá ser desfeita.`,confirmText:'Excluir livro',danger:true,onConfirm:async()=>{try{await Api.delete(`/books/${b.id}`);this.closeBookDetails();await this.loadBooks();return true;}catch(error){this.toast(error.message,'error');return false;}}});
    },

    toast(message, type='success') {
        const el=document.getElementById('appToast'); if(!el)return;
        el.textContent=message; el.dataset.type=type; el.classList.add('show');
        clearTimeout(this.toastTimer); this.toastTimer=setTimeout(()=>el.classList.remove('show'),3200);
    },
    openAppModal({title='BookShelf',message='',fields=[],confirmText='Confirmar',cancelText='Cancelar',danger=false,onConfirm=null}) {
        const modal=document.getElementById('appModal'); if(!modal)return;
        document.getElementById('appModalTitle').textContent=title;
        document.getElementById('appModalMessage').textContent=message;
        const host=document.getElementById('appModalFields');
        host.innerHTML=fields.map(f=>`<label class="app-modal-field" for="${this.escapeHtml(f.id)}">${this.escapeHtml(f.label)}<input id="${this.escapeHtml(f.id)}" type="${this.escapeHtml(f.type||'text')}" value="${this.escapeHtml(f.value??'')}" ${f.min!==undefined?`min="${f.min}"`:''} ${f.max!==undefined?`max="${f.max}"`:''} ${f.step?`step="${f.step}"`:''} placeholder="${this.escapeHtml(f.placeholder||'')}"></label>`).join('');
        const actions=document.getElementById('appModalActions'); actions.innerHTML='';
        const cancel=document.createElement('button');cancel.className='secondary-button';cancel.textContent=cancelText;cancel.onclick=()=>this.closeAppModal();
        const confirm=document.createElement('button');confirm.className=`primary-button${danger?' danger-button':''}`;confirm.textContent=confirmText;
        confirm.onclick=async()=>{confirm.disabled=true;try{const result=onConfirm?await onConfirm():true;if(result!==false)this.closeAppModal();}catch(error){this.toast(error.message||'Não foi possível concluir.','error');}finally{confirm.disabled=false;}};
        actions.append(cancel,confirm);modal.classList.add('open');modal.setAttribute('aria-hidden','false');setTimeout(()=>host.querySelector('input')?.focus(),40);
    },
    closeAppModal(){const modal=document.getElementById('appModal');if(modal){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}},
    async searchCatalog(query){
        const panel=document.getElementById('catalogSearchResults');if(!panel)return;
        if(this.catalogSearchController)this.catalogSearchController.abort();
        const controller=new AbortController();this.catalogSearchController=controller;
        panel.hidden=false;panel.innerHTML='<div class="catalog-results-head"><strong>Resultados do catálogo</strong><button type="button" id="closeCatalogSearch" aria-label="Fechar pesquisa"><i data-lucide="x"></i></button></div><div class="catalog-search-loading">Pesquisando no catálogo…</div>';this.positionCatalogPanel();this.bindCatalogClose();if(window.lucide)window.lucide.createIcons();
        try{
            const result=await Api.get(`/books/search?query=${encodeURIComponent(query)}&maxResults=10`);
            if(controller.signal.aborted)return;
            const items=result?.items||[];
            if(!items.length){panel.innerHTML='<div class="catalog-results-head"><strong>Resultados do catálogo</strong><button type="button" id="closeCatalogSearch" aria-label="Fechar pesquisa"><i data-lucide="x"></i></button></div><div class="catalog-search-loading">Nenhum livro encontrado. Tente outro título ou autor.</div>';this.bindCatalogClose();return;}
            panel.innerHTML='<div class="catalog-results-head"><strong>Resultados do catálogo</strong><button type="button" id="closeCatalogSearch" aria-label="Fechar pesquisa"><i data-lucide="x"></i></button></div>'+items.map((book,i)=>`<article class="catalog-result"><img src="${this.escapeHtml(book.coverUrl||'')}" alt="" onerror="this.style.visibility='hidden'"><div class="catalog-result-info"><strong>${this.escapeHtml(book.title)}</strong><small>${this.escapeHtml(book.author||'Autor desconhecido')} ${book.year?`· ${book.year}`:''}</small><span class="catalog-rating" id="catalogRating${i}">Consultando avaliações…</span></div><button type="button" class="catalog-review-button" data-catalog-review="${i}">Ver resenhas</button></article>`).join('');
            this.bindCatalogClose();this.positionCatalogPanel();if(window.lucide)window.lucide.createIcons();this.bindCatalogClose();this.positionCatalogPanel();if(window.lucide)window.lucide.createIcons();items.forEach((book,i)=>this.loadCatalogReviews(book,i));
            panel.querySelectorAll('[data-catalog-review]').forEach(btn=>btn.addEventListener('click',()=>{const book=items[Number(btn.dataset.catalogReview)];this.showCatalogReviews(book);}));
        }catch(error){if(!controller.signal.aborted)panel.innerHTML=`<div class="catalog-search-loading">${this.escapeHtml(error.message||'Não foi possível pesquisar agora.')}</div>`;}
    },
    bindCatalogClose(){document.getElementById('closeCatalogSearch')?.addEventListener('click',()=>this.closeCatalogSearch());},
    bindCatalogClose(){document.getElementById('closeCatalogSearch')?.addEventListener('click',()=>this.closeCatalogSearch());},
    async loadCatalogReviews(book,index){
        const el=document.getElementById(`catalogRating${index}`);if(!el)return;
        try{const data=await Api.get(`/reviews/catalog?title=${encodeURIComponent(book.title)}&author=${encodeURIComponent(book.author||'')}`);el.textContent=data.count?`★ ${Number(data.averageRating).toFixed(1)} / 5 · ${data.count} avaliação(ões)`:'Ainda sem avaliações no BookShelf';}
        catch{el.textContent='Avaliações da comunidade indisponíveis';}
    },
    async showCatalogReviews(book){
        try{const data=await Api.get(`/reviews/catalog?title=${encodeURIComponent(book.title)}&author=${encodeURIComponent(book.author||'')}`);const reviews=data.reviews||[];this.openAppModal({title:`Resenhas: ${book.title}`,message:data.count?`Média da comunidade: ${Number(data.averageRating).toFixed(1)} de 5 estrelas (${data.count} avaliações).`:'Este livro ainda não possui resenhas no BookShelf.',fields:[]});const host=document.getElementById('appModalFields');host.innerHTML=reviews.length?reviews.map(r=>`<article class="catalog-review"><strong>${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</strong><p>${this.escapeHtml(r.comment||'Avaliação sem comentário.')}</p><small>${new Date(r.createdAt).toLocaleDateString('pt-BR')}</small></article>`).join(''):'<p class="catalog-no-reviews">Quando leitores avaliarem este livro, as resenhas aparecerão aqui.</p>';}
        catch(error){this.toast(error.message||'Não foi possível carregar as resenhas.','error');}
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

document.addEventListener('DOMContentLoaded', () => { Biblioteca.init(); if(window.lucide) window.lucide.createIcons(); });
