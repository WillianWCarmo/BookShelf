using BookShelf.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net.Http.Json;

namespace BookShelf.Tests;

/// <summary>
/// Sobe a API completa com JWT de teste e banco EF InMemory isolado por instância da factory.
/// </summary>
public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"BookShelfTests_{Guid.NewGuid()}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "chave-secreta-de-teste-integration-32chars-min!",
                ["ConnectionStrings:DefaultConnection"] =
                    "Host=localhost;Database=bookshelf_tests;Username=test;Password=test"
            });
        });

        // Substitui o nome do banco InMemory por um único por instância,
        // evitando compartilhamento de dados entre classes de teste.
        builder.ConfigureServices(services =>
        {
            services.RemoveAll(typeof(DbContextOptions<ApplicationDbContext>));
            services.RemoveAll(typeof(ApplicationDbContext));

            services.AddDbContext<ApplicationDbContext>(options =>
            {
                options.UseInMemoryDatabase(_databaseName);
            });
        });
    }

    public HttpClient CreateClientUnauthenticated()
    {
        return CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });
    }

    public async Task<(HttpClient Client, Guid UserId, string Token)> CreateAuthenticatedClientAsync(
        string? email = null,
        string? password = null,
        string? name = null)
    {
        email ??= $"user_{Guid.NewGuid():N}@test.com";
        password ??= "SenhaSegura1";
        name ??= "Usuário Teste";

        var client = CreateClientUnauthenticated();

        var register = await client.PostAsJsonAsync("/api/users", new
        {
            name,
            email,
            password
        });

        register.EnsureSuccessStatusCode();

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password
        });

        loginResponse.EnsureSuccessStatusCode();

        var options = new System.Text.Json.JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        };

        var loginPayload = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>(options);
        Assert.NotNull(loginPayload);
        Assert.False(string.IsNullOrWhiteSpace(loginPayload.Token));

        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", loginPayload.Token);

        return (client, loginPayload.User.Id, loginPayload.Token);
    }

    private sealed class LoginResponse
    {
        public string Token { get; set; } = string.Empty;
        public LoginUser User { get; set; } = new();
    }

    private sealed class LoginUser
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
    }
}
