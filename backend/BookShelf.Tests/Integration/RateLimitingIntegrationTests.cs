using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace BookShelf.Tests.Integration;

/// <summary>
/// Valida a política "login" configurada em Program.cs:
/// FixedWindowLimiter — PermitLimit = 5, Window = 1 minuto, por IP.
/// Cada teste usa factory própria para não compartilhar o contador.
/// </summary>
public class RateLimitingIntegrationTests
{
    [Fact]
    public async Task Login_ShouldReturn429_AfterExceedingPermitLimit()
    {
        await using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClientUnauthenticated();

        var email = $"ratelimit_{Guid.NewGuid():N}@test.com";
        const string password = "SenhaSegura1";

        // Cadastro não usa a política "login"
        var register = await client.PostAsJsonAsync("/api/users", new
        {
            name = "Rate Limit User",
            email,
            password
        });
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        // 5 tentativas dentro do limite (senha errada também consome a cota)
        for (var i = 1; i <= 5; i++)
        {
            var allowed = await client.PostAsJsonAsync("/api/auth/login", new
            {
                email,
                password = "SenhaErrada99"
            });

            Assert.True(
                allowed.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.OK,
                $"Tentativa {i} deveria passar pelo rate limit, status={allowed.StatusCode}");
            Assert.NotEqual(HttpStatusCode.TooManyRequests, allowed.StatusCode);
        }

        // 6ª tentativa — bloqueada
        var blocked = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password
        });

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);

        var contentType = blocked.Content.Headers.ContentType?.MediaType ?? "";
        Assert.Contains("json", contentType, StringComparison.OrdinalIgnoreCase);

        using var doc = await JsonDocument.ParseAsync(await blocked.Content.ReadAsStreamAsync());
        Assert.True(doc.RootElement.TryGetProperty("message", out var message));
        var text = message.GetString() ?? "";
        Assert.False(string.IsNullOrWhiteSpace(text));
        Assert.Contains("minuto", text, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Login_RateLimit_ShouldApplyOnSuccessfulLoginBurst()
    {
        await using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClientUnauthenticated();

        var email = $"burst_{Guid.NewGuid():N}@test.com";
        const string password = "SenhaSegura1";

        var register = await client.PostAsJsonAsync("/api/users", new
        {
            name = "Burst User",
            email,
            password
        });
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        HttpStatusCode? blockedStatus = null;
        var successCount = 0;

        for (var i = 1; i <= 8; i++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", new
            {
                email,
                password
            });

            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                blockedStatus = response.StatusCode;
                break;
            }

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            successCount++;
        }

        Assert.Equal(5, successCount);
        Assert.Equal(HttpStatusCode.TooManyRequests, blockedStatus);
    }
}
