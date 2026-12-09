using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace BookShelf.Tests.Integration;

public class ReviewsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ReviewsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task ReviewLifecycle_ShouldWorkOnlyForOwner()
    {
        var (client, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"rev_{Guid.NewGuid():N}@test.com");

        var createBook = await client.PostAsJsonAsync("/api/books", new
        {
            title = "Livro Avaliado",
            author = "Autor",
            status = "Concluído"
        });
        createBook.EnsureSuccessStatusCode();
        var book = await createBook.Content.ReadFromJsonAsync<JsonElement>();
        var bookId = book.GetProperty("id").GetGuid();

        var createReview = await client.PostAsJsonAsync("/api/reviews", new
        {
            bookId,
            rating = 5,
            comment = "Muito bom"
        });
        Assert.Equal(HttpStatusCode.Created, createReview.StatusCode);

        var review = await createReview.Content.ReadFromJsonAsync<JsonElement>();
        var reviewId = review.GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.OK,
            (await client.GetAsync($"/api/reviews/book/{bookId}")).StatusCode);

        Assert.Equal(HttpStatusCode.OK,
            (await client.PutAsJsonAsync($"/api/reviews/{reviewId}", new
            {
                rating = 4,
                comment = "Bom"
            })).StatusCode);

        var (otherClient, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"other_{Guid.NewGuid():N}@test.com");

        Assert.Equal(HttpStatusCode.NotFound,
            (await otherClient.PutAsJsonAsync($"/api/reviews/{reviewId}", new
            {
                rating = 1,
                comment = "Hack"
            })).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound,
            (await otherClient.DeleteAsync($"/api/reviews/{reviewId}")).StatusCode);

        Assert.Equal(HttpStatusCode.OK,
            (await client.DeleteAsync($"/api/reviews/{reviewId}")).StatusCode);
    }

    [Fact]
    public async Task CannotReviewAnotherUsersBook()
    {
        var (owner, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"owner_{Guid.NewGuid():N}@test.com");

        var createBook = await owner.PostAsJsonAsync("/api/books", new
        {
            title = "Só do dono",
            author = "Autor",
            status = "Lendo"
        });
        createBook.EnsureSuccessStatusCode();
        var book = await createBook.Content.ReadFromJsonAsync<JsonElement>();
        var bookId = book.GetProperty("id").GetGuid();

        var (intruder, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"intruder_{Guid.NewGuid():N}@test.com");

        var review = await intruder.PostAsJsonAsync("/api/reviews", new
        {
            bookId,
            rating = 2,
            comment = "Não deveria"
        });

        Assert.Equal(HttpStatusCode.NotFound, review.StatusCode);
    }
}
