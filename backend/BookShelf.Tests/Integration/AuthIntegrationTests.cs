using System.Net;
using System.Net.Http.Json;

namespace BookShelf.Tests.Integration;

public class AuthIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AuthIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Register_ThenLogin_ShouldReturnJwt()
    {
        var client = _factory.CreateClientUnauthenticated();
        var email = $"auth_{Guid.NewGuid():N}@test.com";

        var register = await client.PostAsJsonAsync("/api/users", new
        {
            name = "Integração Auth",
            email,
            password = "SenhaSegura1"
        });

        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var login = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password = "SenhaSegura1"
        });

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        using var doc = await System.Text.Json.JsonDocument.ParseAsync(
            await login.Content.ReadAsStreamAsync());
        Assert.True(doc.RootElement.TryGetProperty("token", out var token));
        Assert.False(string.IsNullOrWhiteSpace(token.GetString()));
    }

    [Fact]
    public async Task Login_WithWrongPassword_ShouldReturn401()
    {
        var client = _factory.CreateClientUnauthenticated();
        var email = $"auth_{Guid.NewGuid():N}@test.com";

        (await client.PostAsJsonAsync("/api/users", new
        {
            name = "User",
            email,
            password = "SenhaSegura1"
        })).EnsureSuccessStatusCode();

        var login = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password = "SenhaErrada99"
        });

        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    [Fact]
    public async Task Register_DuplicateEmail_ShouldReturn409()
    {
        var client = _factory.CreateClientUnauthenticated();
        var email = $"dup_{Guid.NewGuid():N}@test.com";

        var first = await client.PostAsJsonAsync("/api/users", new
        {
            name = "Primeiro",
            email,
            password = "SenhaSegura1"
        });
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await client.PostAsJsonAsync("/api/users", new
        {
            name = "Segundo",
            email,
            password = "SenhaSegura1"
        });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task ProtectedRoute_WithoutToken_ShouldReturn401()
    {
        var client = _factory.CreateClientUnauthenticated();
        var response = await client.GetAsync("/api/books");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
