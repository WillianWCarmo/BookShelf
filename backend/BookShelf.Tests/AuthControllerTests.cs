using BookShelf.Api.Controllers;
using BookShelf.Api.DTOs;
using BookShelf.Api.Services;
using BookShelf.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;

namespace BookShelf.Tests;

public class AuthControllerTests
{
    private static AuthController CreateController(
        BookShelf.Infrastructure.Data.ApplicationDbContext db)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "chave-secreta-de-teste-com-pelo-menos-32-chars!"
            })
            .Build();

        return new AuthController(
            db,
            new PasswordService(),
            new TokenService(config));
    }

    [Fact]
    public async Task Login_ShouldReturnToken_ForValidCredentials()
    {
        await using var db = TestHelpers.CreateDbContext();
        var passwordService = new PasswordService();
        var hash = passwordService.HashPassword("SenhaCorreta1");
        TestHelpers.CreateUser(db, email: "login@test.com", passwordHash: hash);

        var controller = CreateController(db);

        var result = await controller.Login(new LoginRequest
        {
            Email = "login@test.com",
            Password = "SenhaCorreta1"
        });

        var ok = Assert.IsType<OkObjectResult>(result);
        var payload = ok.Value!;
        var tokenProp = payload.GetType().GetProperty("token");
        Assert.NotNull(tokenProp);
        var token = tokenProp!.GetValue(payload) as string;
        Assert.False(string.IsNullOrWhiteSpace(token));
    }

    [Fact]
    public async Task Login_ShouldFail_ForWrongPassword()
    {
        await using var db = TestHelpers.CreateDbContext();
        var hash = new PasswordService().HashPassword("SenhaCorreta1");
        TestHelpers.CreateUser(db, email: "login@test.com", passwordHash: hash);

        var controller = CreateController(db);

        var result = await controller.Login(new LoginRequest
        {
            Email = "login@test.com",
            Password = "SenhaErrada99"
        });

        Assert.True(
            result is UnauthorizedObjectResult or UnauthorizedResult or ObjectResult { StatusCode: 401 },
            $"Esperado 401, obtido {result.GetType().Name}");
    }

    [Fact]
    public async Task Login_ShouldFail_ForUnknownEmail()
    {
        await using var db = TestHelpers.CreateDbContext();
        var controller = CreateController(db);

        var result = await controller.Login(new LoginRequest
        {
            Email = "naoexiste@test.com",
            Password = "Qualquer1"
        });

        Assert.True(
            result is UnauthorizedObjectResult or UnauthorizedResult or ObjectResult { StatusCode: 401 },
            $"Esperado 401, obtido {result.GetType().Name}");
    }
}
