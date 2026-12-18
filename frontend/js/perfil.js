const Perfil = {
  async init() {
    Auth.requireAuth();
    document.getElementById('logoutButton')?.addEventListener('click', e => { e.preventDefault(); Auth.logout(); });
    document.getElementById('profileForm')?.addEventListener('submit', e => this.save(e));
    await this.load();
  },
  userId() { const user = Auth.getCurrentUser(); return user?.id || user?.Id; },
  async load() {
    const cached = Auth.getCurrentUser() || {};
    this.fill(cached);
    const id = this.userId();
    if (!id) { this.message('Não foi possível identificar sua conta. Entre novamente.', true); return; }
    try {
      const user = await Api.get(`/users/${encodeURIComponent(id)}`);
      this.fill(user);
      localStorage.setItem('bookshelf-user', JSON.stringify(user));
    } catch (error) { this.message(error.message || 'Não foi possível carregar seu perfil.', true); }
  },
  fill(user) {
    const name = user.name || user.Name || '';
    const email = user.email || user.Email || '';
    document.getElementById('name').value = name;
    document.getElementById('email').value = email;
    const initial = (name.trim()[0] || 'U').toUpperCase();
    document.getElementById('profileAvatar').textContent = initial;
    document.getElementById('userAvatar').textContent = initial;
  },
  message(text, error = false) {
    const el = document.getElementById('profileMessage');
    el.textContent = text;
    el.className = `profile-message visible ${error ? 'error' : 'success'}`;
  },
  async save(event) {
    event.preventDefault();
    const button = document.getElementById('saveProfile');
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    if (!name || !email) { this.message('Preencha seu nome e e-mail.', true); return; }
    button.disabled = true; button.textContent = 'Salvando...';
    try {
      const updated = await Api.put('/users/profile', { name, email });
      const current = Auth.getCurrentUser() || {};
      const user = { ...current, id: updated.id || updated.Id || current.id, name: updated.name || updated.Name || name, email: updated.email || updated.Email || email };
      localStorage.setItem('bookshelf-user', JSON.stringify(user));
      this.fill(user); this.message('Perfil atualizado com sucesso!');
    } catch (error) { this.message(error.message || 'Não foi possível salvar as alterações.', true); }
    finally { button.disabled = false; button.textContent = 'Salvar alterações'; }
  }
};
document.addEventListener('DOMContentLoaded', () => Perfil.init());
