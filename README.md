# BookShelf

Biblioteca digital pessoal moderna. Organize seus livros, acompanhe o progresso de leitura, avalie e escreva resenhas.

## Tecnologias

- **Backend:** C# / .NET 10, ASP.NET Core Web API, Entity Framework Core, PostgreSQL, JWT
- **Frontend:** HTML, CSS, JavaScript puro
- **Catálogo externo:** [Open Library API](https://openlibrary.org/developers/api)

## Funcionalidades

- Cadastro e login com JWT
- Biblioteca pessoal isolada por usuário
- Pesquisa automática de livros (Open Library) com capas de alta qualidade
- Cadastro, edição e exclusão de livros
- Filtros por status e gênero, ordenação e busca instantânea
- Progresso de leitura (páginas, percentual, datas)
- Avaliações e resenhas
- Dashboard com estatísticas (total, em andamento, concluídos, páginas lidas, média de notas)

## Estrutura

```text
BookShelf/
├── backend/
│   ├── BookShelf.Api/
│   ├── BookShelf.Domain/
│   ├── BookShelf.Infrastructure/
│   └── BookShelf.Tests/
└── frontend/
    ├── index.html
    ├── pages/
    ├── css/
    └── js/
```

## Pré-requisitos

- .NET 10 SDK
- PostgreSQL
- Python 3 (apenas para servir o frontend localmente) ou qualquer servidor estático

## Configuração

As credenciais ficam em **.NET User Secrets** (não commitadas):

```bash
cd backend/BookShelf.Api
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=bookshelf_db;Username=SEU_USER;Password=SUA_SENHA"
dotnet user-secrets set "Jwt:Key" "uma-chave-secreta-longa-e-segura-com-pelo-menos-32-caracteres"
```

## Migrations

Após atualizar o código (novos campos de progresso de leitura):

```bash
cd backend
dotnet ef database update --project BookShelf.Infrastructure --startup-project BookShelf.Api
```

Se a migration `AddReadingProgress` ainda não existir no seu histórico local, gere-a:

```bash
dotnet ef migrations add AddReadingProgress --project BookShelf.Infrastructure --startup-project BookShelf.Api --output-dir Data/Migrations
dotnet ef database update --project BookShelf.Infrastructure --startup-project BookShelf.Api
```

## Executar

**Terminal 1 – API**

```bash
cd backend
dotnet run --project BookShelf.Api
```

API em: http://localhost:5069

**Terminal 2 – Frontend**

```bash
cd frontend
python -m http.server 5500
# ou: py -m http.server 5500
```

Acesse: http://127.0.0.1:5500

## CORS

O backend libera as origens:

- http://localhost:5500
- http://127.0.0.1:5500
- http://localhost:8000
- http://127.0.0.1:8000

## Capas dos livros

A pesquisa usa a Open Library e monta URLs de capa na ordem:

1. `cover_i` → `https://covers.openlibrary.org/b/id/{id}-L.jpg`
2. ISBN → `https://covers.openlibrary.org/b/isbn/{isbn}-L.jpg`
3. Edition key (OLID)

Quando não há capa, o frontend exibe um placeholder elegante.

## Licença

Projeto de portfólio pessoal.

## Nova experiência visual e funcionalidades

A interface foi unificada com a referência visual escolhida: superfícies creme e brancas, roxo como cor de destaque, cartões discretos, navegação lateral e adaptação para telas menores.

Além da biblioteca e do progresso por livro, a nova versão inclui:

- Dashboard com leitura em destaque, total de livros, páginas lidas e avaliação média.
- Registro diário de páginas lidas, sequência atual e melhor sequência.
- Metas anuais de livros, diárias de páginas e mensais de páginas.
- Calendário resumido de atividade de leitura.
- Valor da coleção, preço individual e cálculo de total e média (preço informado manualmente pelo leitor).
- Lista de desejos e favoritos.
- Visualização de detalhes do livro em modal, com ação separada para editar ou excluir.
- Sugestão automática de gênero a partir dos assuntos retornados pela Open Library; quando não houver classificação disponível, usa "Literatura geral" como sugestão editável.

## Atualização do banco de dados

A migration `20261216000000_AddReadingTrackerAndCollection` adiciona os campos opcionais de preço/favorito/lista de desejos aos livros e cria as tabelas de atividades diárias e metas. Ela preserva os registros existentes. A API aplica migrations pendentes na inicialização.

**Antes de publicar:** faça um backup do PostgreSQL do Render. Depois envie o código ao GitHub e acompanhe o deploy da API no Render. Confirme nos logs que a migration foi aplicada antes de testar as novas funções no site.

## Teste local

Terminal 1 — API (com User Secrets configurados):

```bash
cd backend
dotnet run --project BookShelf.Api --launch-profile http
```

Terminal 2 — frontend:

```bash
cd frontend
py -m http.server 5500
```

Abra `http://127.0.0.1:5500`. Quando aberto em `localhost` ou `127.0.0.1`, o cliente usa a API local em `http://localhost:5069/api`; no domínio publicado, usa a API do Render.

## Publicação

1. Faça backup do banco PostgreSQL do Render.
2. Revise e envie as alterações para o GitHub.
3. Aguarde o deploy do Render e confirme a migration nos logs.
4. Aguarde o deploy da Vercel.
5. Teste login, biblioteca, detalhes, registro de leitura, metas e preços com uma conta existente.

Os preços são cadastrados manualmente; o catálogo Open Library não fornece preço confiável para cada edição. Nenhum preço é inventado ou preenchido automaticamente.

## Diário e calendário de leitura

O acompanhamento de leitura agora registra sessões individuais, com páginas, livro opcional, data, duração e observações. Sessões novas podem ser editadas ou excluídas; ao alterar uma sessão vinculada a um livro, o progresso do livro é ajustado pela diferença de páginas. Registros agregados criados pela versão anterior são preservados como histórico legado e permanecem somente para consulta.

A API aplica a migration `20261218000000_AddReadingSessions` na inicialização, conforme a configuração atual do projeto. A migration adiciona os campos da sessão e remove a restrição que permitia apenas um registro por usuário e dia. O calendário consulta as sessões do mês selecionado.
