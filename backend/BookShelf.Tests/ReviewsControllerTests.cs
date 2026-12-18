using BookShelf.Api.Controllers;
using BookShelf.Domain.Entities;
using Microsoft.AspNetCore.Mvc;

namespace BookShelf.Tests;

public class ReviewsControllerTests
{
    private static ReviewsController CreateController(
        BookShelf.Infrastructure.Data.ApplicationDbContext db,
        Guid userId)
    {
        var controller = new ReviewsController(db);
        TestHelpers.SetUser(controller, userId);
        return controller;
    }

    [Fact]
    public async Task Create_ShouldAllowReviewOnOwnBook()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var book = TestHelpers.CreateBook(db, user.Id);

        var controller = CreateController(db, user.Id);

        var result = await controller.Create(new CreateReviewRequest
        {
            BookId = book.Id,
            Rating = 5,
            Comment = "Excelente leitura."
        });

        var created = Assert.IsType<CreatedAtActionResult>(result);
        Assert.NotNull(created.Value);
        Assert.Equal(1, db.Reviews.Count(r => r.UserId == user.Id && r.BookId == book.Id));
    }

    [Fact]
    public async Task Create_ShouldRejectReviewOnOtherUsersBook()
    {
        await using var db = TestHelpers.CreateDbContext();
        var owner = TestHelpers.CreateUser(db, email: "owner@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");
        var book = TestHelpers.CreateBook(db, owner.Id);

        var controller = CreateController(db, other.Id);

        var result = await controller.Create(new CreateReviewRequest
        {
            BookId = book.Id,
            Rating = 3,
            Comment = "Tentativa indevida"
        });

        Assert.IsType<NotFoundObjectResult>(result);
        Assert.Empty(db.Reviews);
    }

    [Fact]
    public async Task Create_ShouldRejectDuplicateReviewForSameBook()
    {
        await using var db = TestHelpers.CreateDbContext();
        var user = TestHelpers.CreateUser(db);
        var book = TestHelpers.CreateBook(db, user.Id);

        db.Reviews.Add(new Review
        {
            BookId = book.Id,
            UserId = user.Id,
            Rating = 4,
            Comment = "Primeira",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var controller = CreateController(db, user.Id);

        var result = await controller.Create(new CreateReviewRequest
        {
            BookId = book.Id,
            Rating = 5,
            Comment = "Segunda"
        });

        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal(1, db.Reviews.Count());
    }

    [Fact]
    public async Task Update_ShouldOnlyAllowOwnerOfReview()
    {
        await using var db = TestHelpers.CreateDbContext();
        var owner = TestHelpers.CreateUser(db, email: "owner@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");
        var book = TestHelpers.CreateBook(db, owner.Id);

        var review = new Review
        {
            BookId = book.Id,
            UserId = owner.Id,
            Rating = 3,
            Comment = "Original",
            CreatedAt = DateTime.UtcNow
        };
        db.Reviews.Add(review);
        await db.SaveChangesAsync();

        var controller = CreateController(db, other.Id);
        var result = await controller.Update(review.Id, new UpdateReviewRequest
        {
            Rating = 1,
            Comment = "Hack"
        });

        Assert.IsType<NotFoundObjectResult>(result);

        var unchanged = db.Reviews.Single(r => r.Id == review.Id);
        Assert.Equal(3, unchanged.Rating);
        Assert.Equal("Original", unchanged.Comment);
    }

    [Fact]
    public async Task Delete_ShouldOnlyAllowOwnerOfReview()
    {
        await using var db = TestHelpers.CreateDbContext();
        var owner = TestHelpers.CreateUser(db, email: "owner@test.com");
        var other = TestHelpers.CreateUser(db, email: "other@test.com");
        var book = TestHelpers.CreateBook(db, owner.Id);

        var review = new Review
        {
            BookId = book.Id,
            UserId = owner.Id,
            Rating = 5,
            CreatedAt = DateTime.UtcNow
        };
        db.Reviews.Add(review);
        await db.SaveChangesAsync();

        var controller = CreateController(db, other.Id);
        var result = await controller.Delete(review.Id);

        Assert.IsType<NotFoundObjectResult>(result);
        Assert.True(db.Reviews.Any(r => r.Id == review.Id));
    }
}
