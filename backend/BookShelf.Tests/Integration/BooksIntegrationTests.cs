using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace BookShelf.Tests.Integration;

public class BooksIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public BooksIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task FullCrud_ShouldWorkForAuthenticatedUser()
    {
        var (client, _, _) = await _factory.CreateAuthenticatedClientAsync();

        var createResponse = await client.PostAsJsonAsync("/api/books", new
        {
            title = "O Hobbit",
            author = "J.R.R. Tolkien",
            status = "Quero ler",
            genre = "Fantasia",
            coverUrl = "https://covers.openlibrary.org/b/id/6979861-L.jpg",
            rating = 5,
            totalPages = 310
        });

        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var bookId = created.GetProperty("id").GetGuid();

        var getResponse = await client.GetAsync($"/api/books/{bookId}");
        Assert.Equal(HttpStatusCode.OK, getResponse.StatusCode);

        var listResponse = await client.GetAsync("/api/books");
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var list = await listResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(list.GetArrayLength() >= 1);

        var updateResponse = await client.PutAsJsonAsync($"/api/books/{bookId}", new
        {
            title = "O Hobbit",
            author = "J.R.R. Tolkien",
            status = "Lendo",
            genre = "Fantasia",
            coverUrl = "https://covers.openlibrary.org/b/id/6979861-L.jpg",
            rating = 5,
            totalPages = 310,
            currentPage = 40
        });

        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);
        var updated = await updateResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Lendo", updated.GetProperty("status").GetString());
        Assert.Equal(40, updated.GetProperty("currentPage").GetInt32());

        var statsResponse = await client.GetAsync("/api/books/stats");
        Assert.Equal(HttpStatusCode.OK, statsResponse.StatusCode);
        var stats = await statsResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(stats.GetProperty("total").GetInt32() >= 1);
        Assert.True(stats.GetProperty("reading").GetInt32() >= 1);

        var deleteResponse = await client.DeleteAsync($"/api/books/{bookId}");
        Assert.Equal(HttpStatusCode.OK, deleteResponse.StatusCode);

        var getAfterDelete = await client.GetAsync($"/api/books/{bookId}");
        Assert.Equal(HttpStatusCode.NotFound, getAfterDelete.StatusCode);
    }

    [Fact]
    public async Task UserCannotAccessAnotherUsersBook()
    {
        var (clientA, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"a_{Guid.NewGuid():N}@test.com");

        var (clientB, _, _) = await _factory.CreateAuthenticatedClientAsync(
            email: $"b_{Guid.NewGuid():N}@test.com");

        var create = await clientA.PostAsJsonAsync("/api/books", new
        {
            title = "Livro Privado",
            author = "Autor A",
            status = "Quero ler"
        });
        create.EnsureSuccessStatusCode();

        var created = await create.Content.ReadFromJsonAsync<JsonElement>();
        var bookId = created.GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.NotFound,
            (await clientB.GetAsync($"/api/books/{bookId}")).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound,
            (await clientB.PutAsJsonAsync($"/api/books/{bookId}", new
            {
                title = "Hack",
                author = "Invasor",
                status = "Lendo"
            })).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound,
            (await clientB.DeleteAsync($"/api/books/{bookId}")).StatusCode);

        Assert.Equal(HttpStatusCode.OK,
            (await clientA.GetAsync($"/api/books/{bookId}")).StatusCode);
    }

    [Fact]
    public async Task Create_ShouldRejectInvalidProgress()
    {
        var (client, _, _) = await _factory.CreateAuthenticatedClientAsync();

        var response = await client.PostAsJsonAsync("/api/books", new
        {
            title = "Livro",
            author = "Autor",
            status = "Lendo",
            totalPages = 100,
            currentPage = 250
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task SearchCatalog_ShouldRequireAuthentication()
    {
        var anonymous = _factory.CreateClientUnauthenticated();
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await anonymous.GetAsync("/api/books/search?query=hobbit")).StatusCode);

        var (client, _, _) = await _factory.CreateAuthenticatedClientAsync();
        var auth = await client.GetAsync("/api/books/search?query=ho");
        Assert.Equal(HttpStatusCode.BadRequest, auth.StatusCode);
    }

    [Fact]
    public async Task SearchCatalog_WithValidQuery_ShouldReturnOkOrUpstreamError()
    {
        var (client, _, _) = await _factory.CreateAuthenticatedClientAsync();

        var response = await client.GetAsync("/api/books/search?query=harry%20potter&maxResults=3");

        Assert.True(
            response.StatusCode is HttpStatusCode.OK
                or HttpStatusCode.BadGateway
                or HttpStatusCode.GatewayTimeout,
            $"Status inesperado: {response.StatusCode}");

        if (response.StatusCode == HttpStatusCode.OK)
        {
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(body.TryGetProperty("items", out _));
        }
    }
}
