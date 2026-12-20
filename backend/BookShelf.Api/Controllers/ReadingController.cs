using System.Security.Claims;
using BookShelf.Domain.Entities;
using BookShelf.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/reading")]
public class ReadingController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    public ReadingController(ApplicationDbContext db) => _db = db;
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard([FromQuery] DateOnly? localDate)
    {
        var uid = UserId;
        // A interface envia a data local do leitor para evitar a virada antecipada do dia por UTC.
        var today = localDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var activities = await _db.ReadingActivities.AsNoTracking()
            .Where(a => a.UserId == uid && a.ActivityDate >= today.AddDays(-400))
            .OrderByDescending(a => a.ActivityDate).ThenByDescending(a => a.CreatedAt).ToListAsync();
        // A melhor sequência considera todo o histórico, não apenas os últimos 400 dias.
        var dates = (await _db.ReadingActivities.AsNoTracking()
            .Where(a => a.UserId == uid)
            .Select(a => a.ActivityDate)
            .Distinct()
            .ToListAsync()).ToHashSet();
        var cursor = dates.Contains(today) ? today : today.AddDays(-1);
        var streak = 0;
        while (dates.Contains(cursor)) { streak++; cursor = cursor.AddDays(-1); }
        var best = 0; var run = 0; DateOnly? previous = null;
        foreach (var date in dates.OrderBy(d => d)) { run = previous.HasValue && date == previous.Value.AddDays(1) ? run + 1 : 1; best = Math.Max(best, run); previous = date; }
        var goal = await _db.ReadingGoals.FirstOrDefaultAsync(g => g.UserId == uid && g.Year == today.Year);
        goal ??= new ReadingGoal { UserId = uid, Year = today.Year };
        var books = await _db.Books.AsNoTracking().Where(b => b.UserId == uid).ToListAsync();
        var totalPagesRead = await _db.ReadingActivities.Where(a => a.UserId == uid).SumAsync(a => (int?)a.PagesRead) ?? 0;
        var monthPages = activities.Where(a => a.ActivityDate.Year == today.Year && a.ActivityDate.Month == today.Month).Sum(a => a.PagesRead);
        var todayPages = activities.Where(a => a.ActivityDate == today).Sum(a => a.PagesRead);
        var completed = books.Count(b => b.Status == "Concluído" && (b.FinishedAt?.Year ?? b.CreatedAt.Year) == today.Year);
        return Ok(new { currentStreak = streak, bestStreak = best, todayPages, monthPages, totalPagesRead, annualBooksRead = completed,
            goal = new { goal.AnnualBooksTarget, goal.DailyPagesTarget, goal.MonthlyPagesTarget },
            recentActivities = activities.Take(50).Select(a => new { a.Id, date = a.ActivityDate, a.PagesRead, a.BookId, a.DurationMinutes, a.Notes, a.IsLegacy }) });
    }

    [HttpGet("calendar")]
    public async Task<IActionResult> Calendar([FromQuery] int? year, [FromQuery] int? month)
    {
        var now = DateTime.UtcNow;
        var selectedYear = year ?? now.Year;
        var selectedMonth = month ?? now.Month;
        if (selectedYear is < 2000 or > 2200 || selectedMonth is < 1 or > 12)
            return BadRequest(new { message = "Mês ou ano inválido." });
        var start = new DateOnly(selectedYear, selectedMonth, 1);
        var end = start.AddMonths(1);
        var sessions = await _db.ReadingActivities.AsNoTracking()
            .Where(a => a.UserId == UserId && a.ActivityDate >= start && a.ActivityDate < end)
            .OrderBy(a => a.ActivityDate).ThenBy(a => a.CreatedAt)
            .Select(a => new { a.Id, date = a.ActivityDate, a.PagesRead, a.BookId, bookTitle = a.Book != null ? a.Book.Title : null, a.DurationMinutes, a.Notes, a.IsLegacy })
            .ToListAsync();
        return Ok(new { year = selectedYear, month = selectedMonth, daysInMonth = DateTime.DaysInMonth(selectedYear, selectedMonth), sessions });
    }

    public record ActivityRequest(int PagesRead, Guid? BookId, DateOnly? ActivityDate, int? DurationMinutes, string? Notes);
    [HttpPost("activity")]
    public async Task<IActionResult> AddActivity(ActivityRequest request)
    {
        var validation = ValidateActivity(request.PagesRead, request.ActivityDate, request.DurationMinutes, request.Notes);
        if (validation is not null) return BadRequest(new { message = validation });
        var uid = UserId;
        var date = request.ActivityDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var book = await GetOwnedBook(request.BookId, uid);
        if (request.BookId.HasValue && book is null) return NotFound(new { message = "Livro não encontrado." });
        if (book is not null && book.TotalPages.HasValue && (book.CurrentPage ?? 0) + request.PagesRead > book.TotalPages.Value)
            return BadRequest(new { message = "O registro ultrapassa o total de páginas do livro." });
        if (book is not null) ApplyBookProgress(book, request.PagesRead);
        var activity = new ReadingActivity { UserId = uid, ActivityDate = date, PagesRead = request.PagesRead,
            BookId = request.BookId, DurationMinutes = request.DurationMinutes, Notes = CleanNotes(request.Notes), IsLegacy = false };
        _db.ReadingActivities.Add(activity);
        await _db.SaveChangesAsync();
        return Ok(new { activity.Id, date = activity.ActivityDate, activity.PagesRead, activity.BookId, activity.DurationMinutes, activity.Notes, activity.IsLegacy });
    }

    [HttpPut("activity/{id:guid}")]
    public async Task<IActionResult> UpdateActivity(Guid id, ActivityRequest request)
    {
        var validation = ValidateActivity(request.PagesRead, request.ActivityDate, request.DurationMinutes, request.Notes);
        if (validation is not null) return BadRequest(new { message = validation });
        var activity = await _db.ReadingActivities.FirstOrDefaultAsync(a => a.Id == id && a.UserId == UserId);
        if (activity is null) return NotFound(new { message = "Sessão não encontrada." });
        if (activity.IsLegacy) return Conflict(new { message = "Este registro é do histórico antigo e foi preservado. Apenas sessões novas podem ser editadas." });
        var oldBook = activity.BookId.HasValue ? await GetOwnedBook(activity.BookId, UserId) : null;
        var newBook = await GetOwnedBook(request.BookId, UserId);
        if (request.BookId.HasValue && newBook is null) return NotFound(new { message = "Livro não encontrado." });
        if (oldBook?.Id == newBook?.Id)
        {
            var next = (oldBook.CurrentPage ?? 0) + request.PagesRead - activity.PagesRead;
            if (next < 0) return Conflict(new { message = "O progresso atual do livro não permite reduzir esta sessão." });
            if (oldBook.TotalPages.HasValue && next > oldBook.TotalPages.Value) return BadRequest(new { message = "O novo registro ultrapassa o total de páginas do livro." });
            SetBookProgress(oldBook, next);
        }
        else
        {
            if (oldBook is not null) SetBookProgress(oldBook, Math.Max(0, (oldBook.CurrentPage ?? 0) - activity.PagesRead));
            if (newBook is not null)
            {
                var next = (newBook.CurrentPage ?? 0) + request.PagesRead;
                if (newBook.TotalPages.HasValue && next > newBook.TotalPages.Value) return BadRequest(new { message = "O registro ultrapassa o total de páginas do novo livro." });
                ApplyBookProgress(newBook, request.PagesRead);
            }
        }
        activity.PagesRead = request.PagesRead;
        activity.BookId = request.BookId;
        activity.ActivityDate = request.ActivityDate ?? activity.ActivityDate;
        activity.DurationMinutes = request.DurationMinutes;
        activity.Notes = CleanNotes(request.Notes);
        await _db.SaveChangesAsync();
        return Ok(new { activity.Id, date = activity.ActivityDate, activity.PagesRead, activity.BookId, activity.DurationMinutes, activity.Notes });
    }

    [HttpDelete("activity/{id:guid}")]
    public async Task<IActionResult> DeleteActivity(Guid id)
    {
        var activity = await _db.ReadingActivities.FirstOrDefaultAsync(a => a.Id == id && a.UserId == UserId);
        if (activity is null) return NotFound(new { message = "Sessão não encontrada." });
        if (activity.IsLegacy) return Conflict(new { message = "Este registro é do histórico antigo e foi preservado. Apenas sessões novas podem ser excluídas." });
        if (activity.BookId.HasValue)
        {
            var book = await GetOwnedBook(activity.BookId, UserId);
            if (book is not null) SetBookProgress(book, Math.Max(0, (book.CurrentPage ?? 0) - activity.PagesRead));
        }
        _db.ReadingActivities.Remove(activity);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private string? ValidateActivity(int pages, DateOnly? date, int? duration, string? notes)
    {
        if (pages < 1 || pages > 5000) return "Informe entre 1 e 5000 páginas.";
        if (date.HasValue && date.Value > DateOnly.FromDateTime(DateTime.UtcNow)) return "A data da leitura não pode estar no futuro.";
        if (duration is < 1 or > 1440) return "A duração deve ficar entre 1 e 1440 minutos.";
        if (notes?.Length > 1000) return "As observações devem ter no máximo 1000 caracteres.";
        return null;
    }
    private static string? CleanNotes(string? notes) => string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    private Task<Book?> GetOwnedBook(Guid? id, Guid userId) => id.HasValue
        ? _db.Books.FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId)
        : Task.FromResult<Book?>(null);
    private static void ApplyBookProgress(Book book, int pages) => SetBookProgress(book, (book.CurrentPage ?? 0) + pages);
    private static void SetBookProgress(Book book, int page)
    {
        book.CurrentPage = page;
        if (page > 0) { book.Status = "Lendo"; book.StartedAt ??= DateTime.UtcNow; }
        if (book.TotalPages.HasValue && page >= book.TotalPages.Value)
        { book.CurrentPage = book.TotalPages.Value; book.Status = "Concluído"; book.FinishedAt ??= DateTime.UtcNow; }
        else if (book.Status == "Concluído") { book.Status = page > 0 ? "Lendo" : "Quero ler"; book.FinishedAt = null; }
    }

    public record GoalRequest(int AnnualBooksTarget, int DailyPagesTarget, int MonthlyPagesTarget);
    [HttpPut("goals")]
    public async Task<IActionResult> SaveGoals(GoalRequest request)
    {
        if (request.AnnualBooksTarget is < 1 or > 500 || request.DailyPagesTarget is < 1 or > 5000 || request.MonthlyPagesTarget is < 1 or > 100000)
            return BadRequest(new { message = "Confira os limites das metas informadas." });
        var year = DateTime.UtcNow.Year;
        var goal = await _db.ReadingGoals.FirstOrDefaultAsync(g => g.UserId == UserId && g.Year == year);
        if (goal is null) { goal = new ReadingGoal { UserId = UserId, Year = year }; _db.ReadingGoals.Add(goal); }
        goal.AnnualBooksTarget = request.AnnualBooksTarget; goal.DailyPagesTarget = request.DailyPagesTarget; goal.MonthlyPagesTarget = request.MonthlyPagesTarget;
        await _db.SaveChangesAsync(); return Ok(goal);
    }
}
