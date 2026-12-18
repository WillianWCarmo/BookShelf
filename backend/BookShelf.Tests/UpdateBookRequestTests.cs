
using System.ComponentModel.DataAnnotations;
using BookShelf.Api.DTOs;

namespace BookShelf.Tests;

public class UpdateBookRequestTests
{
    private static IList<ValidationResult> ValidateModel(
        UpdateBookRequest request)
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
        var request = new UpdateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Status = "Lendo",
            Rating = 5
        };

        var results = ValidateModel(request);

        Assert.Empty(results);
    }

    [Fact]
    public void ShouldBeInvalid_WhenTitleIsEmpty()
    {
        var request = new UpdateBookRequest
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
        var request = new UpdateBookRequest
        {
            Title = "O Hobbit",
            Author = ""
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Author"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenRatingIsOutsideRange()
    {
        var request = new UpdateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Rating = 0
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Rating"));
    }

    [Fact]
    public void ShouldBeInvalid_WhenStatusIsNotAllowed()
    {
        var request = new UpdateBookRequest
        {
            Title = "O Hobbit",
            Author = "J.R.R. Tolkien",
            Status = "Finalizado"
        };

        var results = ValidateModel(request);

        Assert.Contains(results, r => r.MemberNames.Contains("Status"));
    }
}