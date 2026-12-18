using System.Security.Claims;
using BookShelf.Domain.Entities;
using BookShelf.Infrastructure.Data;
using BookShelf.Api.DTOs;
using BookShelf.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/books")]
public class BooksController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly OpenLibraryService _catalog;

    public BooksController(
        ApplicationDbContext context,
        OpenLibraryService catalog)
    {
        _context = context;
        _catalog = catalog;
    }

    private Guid GetUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userId, out var id))
        {
            throw new UnauthorizedAccessException("Usuário autenticado inválido.");
        }

        return id;
    }

    private static IActionResult? ValidateProgress(int? totalPages, int? currentPage)
    {
        if (currentPage.HasValue && totalPages.HasValue && currentPage > totalPages)
        {
            return new BadRequestObjectResult(new
            {
                message = "A página atual não pode ser maior que o total de páginas."
            });
        }

        if (currentPage.HasValue && currentPage < 0)
        {
            return new BadRequestObjectResult(new
            {
                message = "A página atual não pode ser negativa."
            });
        }

        return null;
    }

    // PESQUISA NO CATÁLOGO EXTERNO (Open Library)
    [HttpGet("search")]
    public async Task<IActionResult> SearchCatalog(
        [FromQuery] string? query,
        [FromQuery] int maxResults = 12,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
        {
            return BadRequest(new
            {
                message = "Informe ao menos 2 caracteres para pesquisar."
            });
        }

        try
        {
            var results = await _catalog.SearchAsync(
                query,
                maxResults,
                cancellationToken);

            return Ok(new
            {
                query = query.Trim(),
                count = results.Count,
                items = results
            });
        }
        catch (TimeoutException)
        {
            return StatusCode(504, new
            {
                message = "A pesquisa demorou demais. Tente novamente."
            });
        }
        catch (HttpRequestException)
        {
            return StatusCode(502, new
            {
                message = "Não foi possível consultar o catálogo de livros no momento."
            });
        }
    }

    // LISTAR, PESQUISAR, FILTRAR E ORDENAR LIVROS
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? genre,
        [FromQuery] string? status,
        [FromQuery] string? sortBy = "createdAt",
        [FromQuery] string? order = "desc")
    {
        var userId = GetUserId();

        var query = _context.Books
            .AsNoTracking()
            .Where(b => b.UserId == userId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var searchTerm = search.Trim().ToLower();

            query = query.Where(b =>
                b.Title.ToLower().Contains(searchTerm) ||
                b.Author.ToLower().Contains(searchTerm));
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            var genreFilter = genre.Trim().ToLower();

            query = query.Where(b =>
                b.Genre != null &&
                b.Genre.ToLower() == genreFilter);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var statusFilter = status.Trim().ToLower();

            query = query.Where(b =>
                b.Status.ToLower() == statusFilter);
        }

        var descending = order?.ToLower() != "asc";

        query = sortBy?.ToLower() switch
        {
            "title" => descending
                ? query.OrderByDescending(b => b.Title)
                : query.OrderBy(b => b.Title),

            "author" => descending
                ? query.OrderByDescending(b => b.Author)
                : query.OrderBy(b => b.Author),

            "createdat" => descending
                ? query.OrderByDescending(b => b.CreatedAt)
                : query.OrderBy(b => b.CreatedAt),

            "rating" => descending
                ? query.OrderByDescending(b => b.Rating)
                : query.OrderBy(b => b.Rating),

            _ => query.OrderByDescending(b => b.CreatedAt)
        };

        var books = await query.ToListAsync();

        return Ok(books);
    }

    // ESTATÍSTICAS DO USUÁRIO
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var userId = GetUserId();

        var books = await _context.Books
            .AsNoTracking()
            .Where(b => b.UserId == userId)
            .ToListAsync();

        var total = books.Count;
        var reading = books.Count(b => b.Status == "Lendo");
        var completed = books.Count(b => b.Status == "Concluído");
        var wantToRead = books.Count(b => b.Status == "Quero ler");
        var paused = books.Count(b => b.Status == "Pausado");
        var abandoned = books.Count(b => b.Status == "Abandonado");

        var rated = books.Where(b => b.Rating.HasValue).ToList();
        var averageRating = rated.Count > 0
            ? Math.Round(rated.Average(b => b.Rating!.Value), 1)
            : 0;

        var pagesRead = books
            .Where(b => b.Status == "Concluído" && b.TotalPages.HasValue)
            .Sum(b => b.TotalPages!.Value)
            + books
            .Where(b => b.Status == "Lendo" && b.CurrentPage.HasValue)
            .Sum(b => b.CurrentPage!.Value);

        var topGenres = books
            .Where(b => !string.IsNullOrWhiteSpace(b.Genre))
            .GroupBy(b => b.Genre!)
            .Select(g => new { genre = g.Key, count = g.Count() })
            .OrderByDescending(g => g.count)
            .Take(5)
            .ToList();

        var recentCompleted = books
            .Where(b => b.Status == "Concluído")
            .OrderByDescending(b => b.FinishedAt ?? b.CreatedAt)
            .Take(5)
            .Select(b => new
            {
                b.Id,
                b.Title,
                b.Author,
                b.CoverUrl,
                b.Rating,
                finishedAt = b.FinishedAt ?? b.CreatedAt
            })
            .ToList();

        return Ok(new
        {
            total,
            reading,
            completed,
            wantToRead,
            paused,
            abandoned,
            averageRating,
            pagesRead,
            topGenres,
            recentCompleted
        });
    }

    // BUSCAR LIVRO PELO ID
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var userId = GetUserId();

        var book = await _context.Books
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId);

        if (book is null)
        {
            return NotFound(new { message = "Livro não encontrado." });
        }

        return Ok(book);
    }

    // CADASTRAR LIVRO
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateBookRequest request)
    {
        var userId = GetUserId();

        if (string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.Author))
        {
            return BadRequest(new { message = "Título e autor são obrigatórios." });
        }

        if (request.Rating.HasValue &&
            (request.Rating < 1 || request.Rating > 5))
        {
            return BadRequest(new { message = "A avaliação deve ser entre 1 e 5." });
        }

        var progressError = ValidateProgress(request.TotalPages, request.CurrentPage);
        if (progressError is not null) return progressError;

        var status = string.IsNullOrWhiteSpace(request.Status)
            ? "Quero ler"
            : request.Status.Trim();

        // Ajusta datas automaticamente conforme o status
        DateTime? startedAt = request.StartedAt;
        DateTime? finishedAt = request.FinishedAt;

        if (status == "Lendo" && startedAt is null)
            startedAt = DateTime.UtcNow;

        if (status == "Concluído")
        {
            finishedAt ??= DateTime.UtcNow;
            startedAt ??= finishedAt;
            if (request.TotalPages.HasValue && !request.CurrentPage.HasValue)
                request.CurrentPage = request.TotalPages;
        }

        var book = new Book
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Title = request.Title.Trim(),
            Author = request.Author.Trim(),
            Description = request.Description?.Trim(),
            CoverUrl = request.CoverUrl?.Trim(),
            Genre = request.Genre?.Trim(),
            Status = status,
            Rating = request.Rating,
            Price = request.Price,
            IsFavorite = request.IsFavorite,
            IsWishlist = request.IsWishlist,
            TotalPages = request.TotalPages,
            CurrentPage = request.CurrentPage,
            StartedAt = startedAt,
            FinishedAt = finishedAt,
            CreatedAt = DateTime.UtcNow
        };

        _context.Books.Add(book);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = book.Id }, book);
    }

    // ATUALIZAR LIVRO
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateBookRequest request)
    {
        var userId = GetUserId();

        var book = await _context.Books
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId);

        if (book is null)
        {
            return NotFound(new { message = "Livro não encontrado." });
        }

        if (string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.Author))
        {
            return BadRequest(new { message = "Título e autor são obrigatórios." });
        }

        if (request.Rating.HasValue &&
            (request.Rating < 1 || request.Rating > 5))
        {
            return BadRequest(new { message = "A avaliação deve ser entre 1 e 5." });
        }

        var progressError = ValidateProgress(request.TotalPages, request.CurrentPage);
        if (progressError is not null) return progressError;

        var previousStatus = book.Status;
        var newStatus = request.Status.Trim();

        book.Title = request.Title.Trim();
        book.Author = request.Author.Trim();
        book.Description = request.Description?.Trim();
        book.CoverUrl = request.CoverUrl?.Trim();
        book.Genre = request.Genre?.Trim();
        book.Status = newStatus;
        book.Rating = request.Rating;
        book.Price = request.Price;
        book.IsFavorite = request.IsFavorite ?? book.IsFavorite;
        book.IsWishlist = request.IsWishlist ?? book.IsWishlist;
        book.TotalPages = request.TotalPages;
        book.CurrentPage = request.CurrentPage;

        // Datas de progresso
        if (request.StartedAt.HasValue)
            book.StartedAt = request.StartedAt;
        else if (newStatus == "Lendo" && book.StartedAt is null)
            book.StartedAt = DateTime.UtcNow;

        if (request.FinishedAt.HasValue)
            book.FinishedAt = request.FinishedAt;
        else if (newStatus == "Concluído" && previousStatus != "Concluído")
        {
            book.FinishedAt = DateTime.UtcNow;
            book.StartedAt ??= book.FinishedAt;
            if (book.TotalPages.HasValue)
                book.CurrentPage = book.TotalPages;
        }
        else if (newStatus != "Concluído")
        {
            book.FinishedAt = null;
        }

        await _context.SaveChangesAsync();

        return Ok(book);
    }

    // EXCLUIR LIVRO
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var userId = GetUserId();

        var book = await _context.Books
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId);

        if (book is null)
        {
            return NotFound(new { message = "Livro não encontrado." });
        }

        _context.Books.Remove(book);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Livro excluído com sucesso." });
    }
}
