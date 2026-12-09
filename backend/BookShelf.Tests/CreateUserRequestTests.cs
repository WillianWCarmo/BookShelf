using System.ComponentModel.DataAnnotations;
using BookShelf.Api.DTOs;

namespace BookShelf.Tests;

public class CreateUserRequestTests
{
    private static IList<ValidationResult> Validate(CreateUserRequest request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, true);
        return results;
    }

    [Fact]
    public void ShouldBeValid_WhenDataIsCorrect()
    {
        var request = new CreateUserRequest
        {
            Name = "Ana Costa",
            Email = "ana@email.com",
            Password = "SenhaForte1"
        };

        Assert.Empty(Validate(request));
    }

    [Theory]
    [InlineData("")]
    [InlineData("ab")]
    public void ShouldBeInvalid_WhenPasswordIsTooShort(string password)
    {
        var request = new CreateUserRequest
        {
            Name = "Ana",
            Email = "ana@email.com",
            Password = password
        };

        var results = Validate(request);
        Assert.Contains(results, r => r.MemberNames.Contains(nameof(CreateUserRequest.Password)));
    }

    [Fact]
    public void ShouldBeInvalid_WhenEmailIsInvalid()
    {
        var request = new CreateUserRequest
        {
            Name = "Ana",
            Email = "nao-e-email",
            Password = "SenhaForte1"
        };

        var results = Validate(request);
        Assert.Contains(results, r => r.MemberNames.Contains(nameof(CreateUserRequest.Email)));
    }

    [Fact]
    public void ShouldBeInvalid_WhenNameIsEmpty()
    {
        var request = new CreateUserRequest
        {
            Name = "",
            Email = "ana@email.com",
            Password = "SenhaForte1"
        };

        var results = Validate(request);
        Assert.Contains(results, r => r.MemberNames.Contains(nameof(CreateUserRequest.Name)));
    }
}
