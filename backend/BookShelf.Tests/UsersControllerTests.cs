using BookShelf.Api.Controllers;
using BookShelf.Api.DTOs;
using BookShelf.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;

namespace BookShelf.Tests;

public class UsersControllerTests
{
    [Fact]
    public async Task Create_ShouldRegisterNewUser()
    {
        await using var db = TestHelpers.CreateDbContext();
        var controller = new UsersController(db, new PasswordService());

        var result = await controller.Create(new CreateUserRequest
        {
            Name = "Novo Usuário",
            Email = "novo@test.com",
            Password = "SenhaSegura1"
        });

        Assert.True(
            result is CreatedAtActionResult or CreatedResult or ObjectResult { StatusCode: 201 or null },
            $"Resultado inesperado: {result.GetType().Name}");

        var user = db.Users.Single(u => u.Email == "novo@test.com");
        Assert.Equal("Novo Usuário", user.Name);
        Assert.NotEqual("SenhaSegura1", user.PasswordHash);
        Assert.True(new PasswordService().VerifyPassword("SenhaSegura1", user.PasswordHash));
    }

    [Fact]
    public async Task Create_ShouldRejectDuplicateEmail()
    {
        await using var db = TestHelpers.CreateDbContext();
        TestHelpers.CreateUser(db, email: "existe@test.com");

        var controller = new UsersController(db, new PasswordService());

        var result = await controller.Create(new CreateUserRequest
        {
            Name = "Outro",
            Email = "existe@test.com",
            Password = "SenhaSegura1"
        });

        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal(1, db.Users.Count(u => u.Email == "existe@test.com"));
    }
}
