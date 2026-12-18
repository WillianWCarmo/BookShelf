
using System.ComponentModel.DataAnnotations;
using BookShelf.Api.DTOs;

namespace BookShelf.Tests;

public class CreateBookRequestTests
{
    private static IList<ValidationResult> ValidateModel(
        CreateBookRequest request)
    {
        var results = new List<ValidationResult>();

        var context = new ValidationContext(request);

        Validator.TryValidateObject(
            request,
            context,
            results,
            validateAllProperties: true
        );

        return results;
    }

    [Fact]
    public void ShouldBeValid_WhenAllFieldsAreCorrect()
    {
        var request = new CreateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Status = "Quero ler",
            Rating = 5
        };

        var results = ValidateModel(request);

        Assert.Empty(results);
    }

    [Fact]
    public void ShouldBeInvalid_WhenTitleIsEmpty()
    {
        var request = new CreateBookRequest
        {
            Title = "",
            Author = "J.R.R. Tolkien"
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Title"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenAuthorIsEmpty()
    {
        var request = new CreateBookRequest
        {
            Title = "O Hobbit",
            Author = ""
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Author"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenTitleExceeds200Characters()
    {
        var request = new CreateBookRequest
        {
            Title = new string('A', 201),
            Author = "J.R.R. Tolkien"
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Title"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenRatingIsOutsideRange()
    {
        var request = new CreateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Rating = 6
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Rating"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenStatusIsNotAllowed()
    {
        var request = new CreateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Status = "Lendo agora"
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Status"));
    }
}
