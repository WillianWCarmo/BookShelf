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
