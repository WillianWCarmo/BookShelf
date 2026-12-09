using System.ComponentModel.DataAnnotations;
using BookShelf.Api.DTOs;

namespace BookShelf.Tests;

public class CreateBookRequestProgressTests
{
    private static IList<ValidationResult> Validate(CreateBookRequest request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, true);
        return results;
    }

    [Fact]
    public void ShouldAcceptValidProgressFields()
    {
        var request = new CreateBookRequest
        {
            Title = "Duna",
            Author = "Frank Herbert",
            Status = "Lendo",
            TotalPages = 688,
            CurrentPage = 120
        };

        Assert.Empty(Validate(request));
    }

    [Fact]
    public void ShouldRejectNegativeCurrentPageViaRange()
    {
        var request = new CreateBookRequest
        {
            Title = "Duna",
            Author = "Frank Herbert",
            Status = "Lendo",
            TotalPages = 100,
            CurrentPage = -1
        };

        var results = Validate(request);
        Assert.Contains(results, r => r.MemberNames.Contains(nameof(CreateBookRequest.CurrentPage)));
    }

    [Fact]
    public void ShouldRejectZeroTotalPages()
    {
        var request = new CreateBookRequest
        {
            Title = "Duna",
            Author = "Frank Herbert",
            Status = "Lendo",
            TotalPages = 0
        };

        var results = Validate(request);
        Assert.Contains(results, r => r.MemberNames.Contains(nameof(CreateBookRequest.TotalPages)));
    }
}
