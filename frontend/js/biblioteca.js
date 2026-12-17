const Biblioteca = {
    books: [],
    stats: null,
    selectedBookId: null,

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
        document.getElementById('globalSearchInput')
            ?.addEventListener('input', event => {
                const localSearch = document.getElementById('searchInput');
                if (localSearch) localSearch.value = event.target.value;
                this.applyFilters();
            });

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
        if (!status) return;
        const select = document.getElementById('statusFilter');
        if (select) select.value = status;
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
        const host = document.getElementById('featuredReading');
        if (!host) return;
        const book = this.books.find(item => item.status === 'Lendo');
        if (!book) {
            host.querySelector('.feature-book').innerHTML = `<div class="feature-placeholder">📖</div><div><h3>Nenhuma leitura em andamento</h3><p>Escolha um livro da sua biblioteca para começar.</p></div>`;
            host.querySelector('.feature-progress').innerHTML = `<strong>0%</strong><p>Seu próximo capítulo começa aqui.</p><a class="primary-button" href="adicionar-livro.html">Adicionar livro</a>`;
            return;
        }
        const percent = this.getProgressPercent(book) ?? 0;
        const cover = book.coverUrl
            ? `<img src="${this.escapeHtml(book.coverUrl)}" alt="Capa de ${this.escapeHtml(book.title)}">`
            : `<div class="feature-placeholder">📖</div>`;
        host.querySelector('.feature-book').innerHTML = `${cover}<div><h3>${this.escapeHtml(book.title)}</h3><p>${this.escapeHtml(book.author || 'Autor não informado')}</p><p>${this.escapeHtml(book.genre || 'Gênero não informado')}</p></div>`;
        host.querySelector('.feature-progress').innerHTML = `<strong>${percent}%</strong><p>${book.currentPage || 0} de ${book.totalPages || '?'} páginas</p><button class="primary-button" type="button" id="featureOpenBook">Ver detalhes</button>`;
        document.getElementById('featureOpenBook')?.addEventListener('click', () => this.openBookDetails(book.id));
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

    bindNewFeatures() {
        document.querySelectorAll('[data-view]').forEach(link => link.addEventListener('click', event => {
            event.preventDefault(); this.switchView(link.dataset.view);
        }));
        document.getElementById('registerReadingButton')?.addEventListener('click', () => this.openReadingModal());
        document.getElementById('closeReadingModal')?.addEventListener('click', () => this.closeReadingModal());
        document.getElementById('cancelReading')?.addEventListener('click', () => this.closeReadingModal());
        document.getElementById('readingModal')?.addEventListener('click', e => { if (e.target.id === 'readingModal') this.closeReadingModal(); });
        document.getElementById('readingForm')?.addEventListener('submit', e => this.saveReadingActivity(e));
        document.getElementById('saveGoalsButton')?.addEventListener('click', () => this.saveGoals());
        ['collectionList','wishlistList','favoritesList'].forEach(id => document.getElementById(id)?.addEventListener('click', e => {
            const card = e.target.closest('[data-book-id]'); if (card) this.openBookDetails(card.dataset.bookId);
            const priceButton = e.target.closest('[data-price-book]'); if (priceButton) { e.stopPropagation(); this.changeBookPrice(priceButton.dataset.priceBook); }
        }));
    },

    switchView(view) {
        const isDashboard = view === 'dashboard' || view === 'library';
        const dashboardNodes = ['featuredReading', 'streakPill', 'dashboardGreeting', 'dashboardDate', 'dashboard-stats-placeholder'];
        const feature = document.getElementById('featuredReading');
        const extras = document.getElementById('extraViews');
        const librarySection = document.getElementById('bookGrid')?.closest('section');
        const stats = document.querySelector('.dashboard-stats');
        const panels = document.querySelector('.dashboard-extras');
        [feature, stats, panels].forEach(el => { if (el) el.hidden = !isDashboard; });
        if (librarySection) librarySection.hidden = view !== 'library' && view !== 'dashboard';
        if (extras) extras.hidden = isDashboard;
        document.querySelectorAll('.app-view').forEach(el => el.hidden = el.id !== `view-${view}`);
        document.querySelectorAll('[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === view));
        if (view === 'dashboard') { if (librarySection) librarySection.hidden = false; }
        if (view === 'collection') this.renderCollection();
        if (view === 'wishlist') this.renderSpecialList('wishlistList', b => b.isWishlist);
        if (view === 'favorites') this.renderSpecialList('favoritesList', b => b.isFavorite);
        if (view === 'goals' || view === 'statistics') this.loadReadingDashboard();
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
            set('goalDailyProgress', `${data.todayPages || 0} páginas`);
            set('goalMonthlyProgress', `${data.monthPages || 0} páginas`);
            const dailyBar = document.getElementById('dailyGoalBar'); if (dailyBar) dailyBar.style.width = `${Math.min(100, (data.todayPages || 0) / (goal.dailyPagesTarget || 20) * 100)}%`;
            const monthlyBar = document.getElementById('monthlyGoalBar'); if (monthlyBar) monthlyBar.style.width = `${Math.min(100, (data.monthPages || 0) / (goal.monthlyPagesTarget || 600) * 100)}%`;
            const goal = data.goal || {};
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
        const map = new Map(activities.map(a => [String(a.date).slice(0,10), a.pagesRead]));
        const days = Array.from({length: 35}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (34-i)); const key = d.toISOString().slice(0,10); return `<span title="${key}: ${map.get(key) || 0} páginas" class="activity-day ${map.has(key) ? 'has-activity' : ''}"></span>`; });
        host.innerHTML = days.join('');
    },

    openReadingModal() {
        const select = document.getElementById('activityBookId');
        if (select) select.innerHTML = '<option value="">Leitura geral</option>' + this.books.filter(b => b.status === 'Lendo').map(b => `<option value="${this.escapeHtml(b.id)}">${this.escapeHtml(b.title)}</option>`).join('');
        document.getElementById('readingModal')?.classList.add('open');
        document.getElementById('readingModal')?.setAttribute('aria-hidden','false');
    },
    closeReadingModal() { document.getElementById('readingModal')?.classList.remove('open'); document.getElementById('readingModal')?.setAttribute('aria-hidden','true'); },
    async saveReadingActivity(event) {
        event.preventDefault();
        const pages = Number(document.getElementById('activityPages').value);
        const bookId = document.getElementById('activityBookId').value || null;
        const now = new Date(); const activityDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        try { await Api.post('/reading/activity', { pagesRead: pages, bookId, activityDate }); this.closeReadingModal(); event.target.reset(); await this.loadBooks(); await this.loadReadingDashboard(); alert('Leitura registrada! Continue assim.'); }
        catch (error) { alert(error.message); }
    },
    async saveGoals() {
        const body = { annualBooksTarget: Number(document.getElementById('annualBooksTarget').value), dailyPagesTarget: Number(document.getElementById('dailyPagesTarget').value), monthlyPagesTarget: Number(document.getElementById('monthlyPagesTarget').value) };
        try { await Api.put('/reading/goals', body); await this.loadReadingDashboard(); alert('Metas salvas com sucesso!'); } catch (error) { alert(error.message); }
    },
    money(value) { return Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); },
    renderCollection() {
        const priced = this.books.filter(b => b.price !== null && b.price !== undefined && b.price !== '');
        const total = priced.reduce((sum,b) => sum + Number(b.price),0);
        const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
        set('collectionTotal',this.money(total)); set('collectionPriced',priced.length); set('collectionAverage',this.money(priced.length ? total/priced.length : 0));
        const host=document.getElementById('collectionList'); if(!host)return;
        host.innerHTML=this.books.map(b=>`<article class="collection-row" data-book-id="${this.escapeHtml(b.id)}"><div class="collection-book">${b.coverUrl?`<img src="${this.escapeHtml(b.coverUrl)}" alt="">`:'<span>📚</span>'}<div><strong>${this.escapeHtml(b.title)}</strong><small>${this.escapeHtml(b.author)}</small></div></div><strong>${b.price==null?'Não informado':this.money(b.price)}</strong><button class="secondary-button" data-price-book="${this.escapeHtml(b.id)}">${b.price==null?'Adicionar preço':'Alterar preço'}</button></article>`).join('') || '<p class="empty-state">Sua coleção ainda está vazia.</p>';
    },
    async changeBookPrice(id) {
        const b=this.books.find(x=>String(x.id)===String(id)); if(!b)return;
        const raw=prompt(`Preço de "${b.title}" em reais (deixe vazio para remover):`,b.price ?? ''); if(raw===null)return;
        const price=raw.trim()===''?null:Number(raw.replace(',','.')); if(price!==null&&(!Number.isFinite(price)||price<0)){alert('Informe um preço válido.');return;}
        await this.updateBook(b,{price}); this.renderCollection();
    },
    renderSpecialList(hostId, predicate) {
        const host=document.getElementById(hostId); if(!host)return; const items=this.books.filter(predicate);
        host.innerHTML=items.length?items.map(b=>`<article class="book-card" data-book-id="${this.escapeHtml(b.id)}"><div class="book-cover">${b.coverUrl?`<img src="${this.escapeHtml(b.coverUrl)}" alt="">`:'📖'}</div><div class="book-info"><h3 class="book-title">${this.escapeHtml(b.title)}</h3><p class="book-author">${this.escapeHtml(b.author)}</p><span class="book-status">${this.escapeHtml(b.status)}</span></div></article>`).join(''):'<p class="empty-state">Nenhum livro nesta lista ainda.</p>';
    },
    async updateBook(book, changes) {
        const payload={title:book.title,author:book.author,description:book.description,coverUrl:book.coverUrl,genre:book.genre,status:book.status,rating:book.rating,totalPages:book.totalPages,currentPage:book.currentPage,startedAt:book.startedAt,finishedAt:book.finishedAt,price:book.price,isFavorite:book.isFavorite,isWishlist:book.isWishlist,...changes};
        try { await Api.put(`/books/${book.id}`,payload); Object.assign(book,changes); this.renderSpecialList('wishlistList',b=>b.isWishlist); this.renderSpecialList('favoritesList',b=>b.isFavorite); }
        catch(error){alert(error.message);}
    },
    async toggleBookFlag(flag) {
        const b=this.books.find(x=>String(x.id)===String(this.selectedBookId)); if(!b)return;
        const key=flag==='IsFavorite'?'isFavorite':'isWishlist'; await this.updateBook(b,{[key]:!b[key]});
        const button=document.getElementById(flag==='IsFavorite'?'toggleFavoriteFromDetail':'toggleWishlistFromDetail'); if(button)button.textContent=b[key]?(flag==='IsFavorite'?'★ Favorito':'♥ Na lista de desejos'):(flag==='IsFavorite'?'☆ Favoritar':'♡ Lista de desejos');
    },
    async deleteSelectedBook() {
        const b=this.books.find(x=>String(x.id)===String(this.selectedBookId)); if(!b||!confirm(`Excluir "${b.title}" da biblioteca?`))return;
        try { await Api.delete(`/books/${b.id}`); this.closeBookDetails(); await this.loadBooks(); } catch(error){alert(error.message);}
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
