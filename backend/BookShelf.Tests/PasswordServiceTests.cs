
using BookShelf.Infrastructure.Services;

namespace BookShelf.Tests;

public class PasswordServiceTests
{
    private readonly PasswordService _passwordService = new();

    [Fact]
    public void HashPassword_ShouldReturnDifferentValueFromOriginalPassword()
    {
        var password = "MinhaSenha123!";

        var hash = _passwordService.HashPassword(password);

        Assert.NotEqual(password, hash);
        Assert.NotEmpty(hash);
    }

    [Fact]
    public void VerifyPassword_ShouldReturnTrueForCorrectPassword()
    {
        var password = "MinhaSenha123!";
        var hash = _passwordService.HashPassword(password);

        var result = _passwordService.VerifyPassword(password, hash);

        Assert.True(result);
    }

    [Fact]
    public void VerifyPassword_ShouldReturnFalseForIncorrectPassword()
    {
        var password = "MinhaSenha123!";
        var incorrectPassword = "SenhaErrada456!";
        var hash = _passwordService.HashPassword(password);

        var result = _passwordService.VerifyPassword(
            incorrectPassword,
            hash
        );

        Assert.False(result);
    }
}
