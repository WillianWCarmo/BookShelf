
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using BookShelf.Domain.Entities;
using BookShelf.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Api.Controllers;

[ApiController]
[Route("api/reviews")]
[Authorize]
public class ReviewsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ReviewsController(ApplicationDbContext context)
    {
        _context = context;
    }

    private Guid GetUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userId, out var parsedUserId))
            throw new UnauthorizedAccessException();

        return parsedUserId;
    }

    // Consulta pública de avaliações agregadas para resultados do catálogo externo.
    [AllowAnonymous]
    [HttpGet("catalog")]
    public async Task<IActionResult> GetCatalogReviews([FromQuery] string title, [FromQuery] string? author)
    {
        if (string.IsNullOrWhiteSpace(title) || title.Trim().Length < 2)
            return BadRequest(new { message = "Informe o título do livro." });

        var normalizedTitle = title.Trim().ToLower();
        var normalizedAuthor = (author ?? string.Empty).Trim().ToLower();

        var reviews = await _context.Reviews
            .AsNoTracking()
            .Where(r => r.Book.Title.ToLower() == normalizedTitle &&
                        (normalizedAuthor == string.Empty || r.Book.Author.ToLower() == normalizedAuthor))
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new { r.Rating, r.Comment, r.CreatedAt })
            .ToListAsync();

        return Ok(new
        {
            count = reviews.Count,
            averageRating = reviews.Count == 0 ? 0 : Math.Round(reviews.Average(r => r.Rating), 1),
            reviews
        });
    }

    // Listar avaliações de um livro da própria biblioteca
    [HttpGet("book/{bookId:guid}")]
    public async Task<IActionResult> GetByBook(Guid bookId)
    {
        var userId = GetUserId();

        var bookExists = await _context.Books
            .AnyAsync(b => b.Id == bookId && b.UserId == userId);

        if (!bookExists)
            return NotFound(new { message = "Livro não encontrado na sua biblioteca." });

        var reviews = await _context.Reviews
            .Where(r => r.BookId == bookId && r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id,
                r.BookId,
                r.UserId,
                r.Rating,
                r.Comment,
                r.CreatedAt,
                IsOwner = true
            })
            .ToListAsync();

        return Ok(reviews);
    }

    // Criar avaliação
    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreateReviewRequest request)
    {
        var userId = GetUserId();

        if (request.BookId == Guid.Empty)
            return BadRequest(new { message = "Livro inválido." });

        var book = await _context.Books
            .FirstOrDefaultAsync(b =>
                b.Id == request.BookId && b.UserId == userId);

        if (book == null)
            return NotFound(new { message = "Livro não encontrado na sua biblioteca." });

        var alreadyReviewed = await _context.Reviews
            .AnyAsync(r =>
                r.BookId == request.BookId && r.UserId == userId);

        if (alreadyReviewed)
            return Conflict(new { message = "Você já avaliou este livro." });

        var review = new Review
        {
            BookId = request.BookId,
            UserId = userId,
            Rating = request.Rating,
            Comment = request.Comment?.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        _context.Reviews.Add(review);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetByBook),
            new { bookId = review.BookId },
            new
            {
                review.Id,
                review.BookId,
                review.Rating,
                review.Comment,
                review.CreatedAt
            });
    }

    // Editar avaliação própria
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateReviewRequest request)
    {
        var userId = GetUserId();

        var review = await _context.Reviews
            .FirstOrDefaultAsync(r =>
                r.Id == id && r.UserId == userId);

        if (review == null)
            return NotFound(new { message = "Avaliação não encontrada." });

        review.Rating = request.Rating;
        review.Comment = request.Comment?.Trim();

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Avaliação atualizada com sucesso.",
            review.Id,
            review.Rating,
            review.Comment
        });
    }

    // Excluir avaliação própria
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var userId = GetUserId();

        var review = await _context.Reviews
            .FirstOrDefaultAsync(r =>
                r.Id == id && r.UserId == userId);

        if (review == null)
            return NotFound(new { message = "Avaliação não encontrada." });

        _context.Reviews.Remove(review);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Avaliação excluída com sucesso." });
    }
}

public class CreateReviewRequest
{
    public Guid BookId { get; set; }

    [Range(1, 5, ErrorMessage = "A avaliação deve ser entre 1 e 5.")]
    public int Rating { get; set; }

    [MaxLength(1000, ErrorMessage = "O comentário deve ter no máximo 1000 caracteres.")]
    public string? Comment { get; set; }
}

public class UpdateReviewRequest
{
    [Range(1, 5, ErrorMessage = "A avaliação deve ser entre 1 e 5.")]
    public int Rating { get; set; }

    [MaxLength(1000, ErrorMessage = "O comentário deve ter no máximo 1000 caracteres.")]
    public string? Comment { get; set; }
}