using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using BookShelf.Api.Services;
using BookShelf.Domain.Entities;
using Microsoft.Extensions.Configuration;

namespace BookShelf.Tests;

public class TokenServiceTests
{
    private static TokenService CreateService(string key = "chave-secreta-de-teste-com-pelo-menos-32-chars!")
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = key
            })
            .Build();

        return new TokenService(config);
    }

    [Fact]
    public void GenerateToken_ShouldReturnNonEmptyTokenAndFutureExpiration()
    {
        var service = CreateService();
        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = "Maria Silva",
            Email = "maria@test.com"
        };

        var (token, expiresAt) = service.GenerateToken(user);

        Assert.False(string.IsNullOrWhiteSpace(token));
        Assert.True(expiresAt > DateTime.UtcNow);
        Assert.True(expiresAt <= DateTime.UtcNow.AddHours(1).AddMinutes(1));
    }

    [Fact]
    public void GenerateToken_ShouldContainUserClaims()
    {
        var service = CreateService();
        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = "João",
            Email = "joao@test.com"
        };

        var (token, _) = service.GenerateToken(user);
        var handler = new JwtSecurityTokenHandler();
        var jwt = handler.ReadJwtToken(token);

        Assert.Equal(user.Id.ToString(),
            jwt.Claims.First(c => c.Type == ClaimTypes.NameIdentifier).Value);
        Assert.Equal(user.Name,
            jwt.Claims.First(c => c.Type == ClaimTypes.Name).Value);
        Assert.Equal(user.Email,
            jwt.Claims.First(c => c.Type == ClaimTypes.Email).Value);
        Assert.Equal("BookShelf.Api", jwt.Issuer);
        Assert.Contains("BookShelf.Client", jwt.Audiences);
    }

    [Fact]
    public void GenerateToken_ShouldThrow_WhenJwtKeyIsMissing()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>())
            .Build();

        var service = new TokenService(config);
        var user = new User { Id = Guid.NewGuid(), Name = "X", Email = "x@test.com" };

        Assert.Throws<InvalidOperationException>(() => service.GenerateToken(user));
    }
}
