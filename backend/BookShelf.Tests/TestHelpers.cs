using System.Security.Claims;
using BookShelf.Domain.Entities;
using BookShelf.Infrastructure.Data;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Tests;

public static class TestHelpers
{
    public static ApplicationDbContext CreateDbContext(string? name = null)
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(name ?? Guid.NewGuid().ToString())
            .Options;

        return new ApplicationDbContext(options);
    }

    public static void SetUser(ControllerBase controller, Guid userId, string? email = null, string? name = null)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, email ?? "user@test.com"),
            new(ClaimTypes.Name, name ?? "Test User")
        };

        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
    }

    public static User CreateUser(
        ApplicationDbContext db,
        string name = "Leitor Teste",
        string email = "leitor@test.com",
        string passwordHash = "hash")
    {
        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            CreatedAt = DateTime.UtcNow
        };

        db.Users.Add(user);
        db.SaveChanges();
        return user;
    }

    public static Book CreateBook(
        ApplicationDbContext db,
        Guid userId,
        string title = "Livro Teste",
        string author = "Autor Teste",
        string status = "Quero ler",
        int? rating = null,
        string? coverUrl = null)
    {
        var book = new Book
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Title = title,
            Author = author,
            Status = status,
            Rating = rating,
            CoverUrl = coverUrl,
            CreatedAt = DateTime.UtcNow
        };

        db.Books.Add(book);
        db.SaveChanges();
        return book;
    }
}
