using BookShelf.Api.Controllers;
using BookShelf.Api.DTOs;
using BookShelf.Api.Services;
using BookShelf.Domain.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace BookShelf.Tests;

public class BooksControllerTests
{
    private static BooksController CreateController(
        BookShelf.Infrastructure.Data.ApplicationDbContext db,
        Guid userId,
        OpenLibraryService? catalog = null)
    {
        // OpenLibraryService não é usado na maioria dos testes de CRUD
        catalog ??= new OpenLibraryService(new HttpClient());

        var controller = new BooksController(db, catalog);
        TestHelpers.SetUser(controller, userId);
        return controller;
    }

    [Fact]
    public async Task Create_ShouldPersistBookForAuthenticatedUser()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var controller = CreateController(db, user.Id);

        var request = new CreateBookRequest
        {
            Title = "1984",
            Author = "George Orwell",
            Status = "Quero ler",
            CoverUrl = "https://covers.openlibrary.org/b/id/123-L.jpg",
            Genre = "Ficção",
            Rating = 5,
            TotalPages = 328
        };

        var result = await controller.Create(request);

        var created = Assert.IsType<CreatedAtActionResult>(result);
        var book = Assert.IsType<Book>(created.Value);

        Assert.Equal("1984", book.Title);
        Assert.Equal(user.Id, book.UserId);
        Assert.Equal("https://covers.openlibrary.org/b/id/123-L.jpg", book.CoverUrl);
        Assert.Equal(328, book.TotalPages);

        Assert.Equal(1, db.Books.Count(b => b.UserId == user.Id));
    }

    [Fact]
    public async Task Create_ShouldRejectCurrentPageGreaterThanTotalPages()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var controller = CreateController(db, user.Id);

        var request = new CreateBookRequest
        {
            Title = "Livro",
            Author = "Autor",
            Status = "Lendo",
            TotalPages = 100,
            CurrentPage = 150
        };

        var result = await controller.Create(request);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.NotNull(badRequest.Value);
    }

    [Fact]
    public async Task GetAll_ShouldReturnOnlyBooksOfAuthenticatedUser()
    {
        await using var db = TestHelpers.CreateDbContext();
        var userA = TestHelpers.CreateUser(db, email: "a@test.com");
        var userB = TestHelpers.CreateUser(db, email: "b@test.com");

        TestHelpers.CreateBook(db, userA.Id, "Livro A");
        TestHelpers.CreateBook(db, userA.Id, "Outro A");
        TestHelpers.CreateBook(db, userB.Id, "Livro B");

        var controller = CreateController(db, userA.Id);
        var result = await controller.GetAll(null, null, null);

        var ok = Assert.IsType<OkObjectResult>(result);
        var books = Assert.IsAssignableFrom<IEnumerable<Book>>(ok.Value).ToList();

        Assert.Equal(2, books.Count);
        Assert.All(books, b => Assert.Equal(userA.Id, b.UserId));
        Assert.DoesNotContain(books, b => b.Title == "Livro B");
    }

    [Fact]
    public async Task Update_ShouldNotAllowEditingBookOfAnotherUser()
    {
        await using var db = TestHelpers.CreateDbContext();
        var owner = TestHelpers.CreateUser(db, email: "owner@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");
        var book = TestHelpers.CreateBook(db, owner.Id, "Privado");

        var controller = CreateController(db, other.Id);

        var request = new UpdateBookRequest
        {
            Title = "Hackeado",
            Author = "Invasor",
            Status = "Lendo"
        };

        var result = await controller.Update(book.Id, request);

        Assert.IsType<NotFoundObjectResult>(result);

        var still = db.Books.Single(b => b.Id == book.Id);
        Assert.Equal("Privado", still.Title);
    }

    [Fact]
    public async Task Delete_ShouldRemoveOnlyOwnBook()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var book = TestHelpers.CreateBook(db, user.Id);

        var controller = CreateController(db, user.Id);
        var result = await controller.Delete(book.Id);

        Assert.IsType<OkObjectResult>(result);
        Assert.False(db.Books.Any(b => b.Id == book.Id));
    }

    [Fact]
    public async Task Delete_ShouldReturnNotFound_ForOtherUsersBook()
    {
        await using var db = TestHelpers.CreateDbContext();
        var owner = TestHelpers.CreateUser(db, email: "owner@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");
        var book = TestHelpers.CreateBook(db, owner.Id);

        var controller = CreateController(db, other.Id);
        var result = await controller.Delete(book.Id);

        Assert.IsType<NotFoundObjectResult>(result);
        Assert.True(db.Books.Any(b => b.Id == book.Id));
    }

    [Fact]
    public async Task Update_ShouldSetFinishedAt_WhenStatusBecomesCompleted()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var book = TestHelpers.CreateBook(db, user.Id, status: "Lendo");
        book.TotalPages = 200;
        book.CurrentPage = 50;
        await db.SaveChangesAsync();

        var controller = CreateController(db, user.Id);

        var request = new UpdateBookRequest
        {
            Title = book.Title,
            Author = book.Author,
            Status = "Concluído",
            TotalPages = 200,
            CurrentPage = 50
        };

        var result = await controller.Update(book.Id, request);
        var ok = Assert.IsType<OkObjectResult>(result);
        var updated = Assert.IsType<Book>(ok.Value);

        Assert.Equal("Concluído", updated.Status);
        Assert.NotNull(updated.FinishedAt);
        Assert.Equal(200, updated.CurrentPage);
    }

    [Fact]
    public async Task GetStats_ShouldAggregateOnlyUserBooks()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db, email: "stats@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");

        TestHelpers.CreateBook(db, user.Id, status: "Lendo");
        TestHelpers.CreateBook(db, user.Id, status: "Concluído", rating: 4);
        TestHelpers.CreateBook(db, user.Id, status: "Quero ler");
        TestHelpers.CreateBook(db, other.Id, status: "Concluído", rating: 5);

        var controller = CreateController(db, user.Id);
        var result = await controller.GetStats();

        var ok = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(ok.Value);

        var json = System.Text.Json.JsonSerializer.Serialize(ok.Value);
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        var root = doc.RootElement;

        Assert.Equal(3, root.GetProperty("total").GetInt32());
        Assert.Equal(1, root.GetProperty("reading").GetInt32());
        Assert.Equal(1, root.GetProperty("completed").GetInt32());
        Assert.Equal(1, root.GetProperty("wantToRead").GetInt32());
        Assert.Equal(4.0, root.GetProperty("averageRating").GetDouble());
    }

    [Fact]
    public async Task GetAll_ShouldFilterByStatusAndSearch()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);

        TestHelpers.CreateBook(db, user.Id, "O Hobbit", "Tolkien", "Concluído");
        TestHelpers.CreateBook(db, user.Id, "Duna", "Herbert", "Lendo");
        TestHelpers.CreateBook(db, user.Id, "Fundação", "Asimov", "Quero ler");

        var controller = CreateController(db, user.Id);

        var byStatus = await controller.GetAll(null, null, "Lendo");
        var okStatus = Assert.IsType<OkObjectResult>(byStatus);
        var listStatus = Assert.IsAssignableFrom<IEnumerable<Book>>(okStatus.Value).ToList();
        Assert.Single(listStatus);
        Assert.Equal("Duna", listStatus[0].Title);

        var bySearch = await controller.GetAll("hobbit", null, null);
        var okSearch = Assert.IsType<OkObjectResult>(bySearch);
        var listSearch = Assert.IsAssignableFrom<IEnumerable<Book>>(okSearch.Value).ToList();
        Assert.Single(listSearch);
        Assert.Equal("O Hobbit", listSearch[0].Title);
    }
}
