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
    public async Task<IActionResult> Dashboard()
    {
        var uid = UserId;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var activities = await _db.ReadingActivities.AsNoTracking()
            .Where(a => a.UserId == uid && a.ActivityDate >= today.AddDays(-400))
            .OrderByDescending(a => a.ActivityDate).ToListAsync();
        var dates = activities.Select(a => a.ActivityDate).ToHashSet();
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
            recentActivities = activities.Take(35).Select(a => new { date = a.ActivityDate, a.PagesRead, a.BookId }) });
    }

    public record ActivityRequest(int PagesRead, Guid? BookId, DateOnly? ActivityDate);
    [HttpPost("activity")]
    public async Task<IActionResult> AddActivity(ActivityRequest request)
    {
        if (request.PagesRead < 1 || request.PagesRead > 5000) return BadRequest(new { message = "Informe entre 1 e 5000 páginas." });
        var uid = UserId; var today = request.ActivityDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        if (today > DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1)) return BadRequest(new { message = "A data da leitura não pode estar no futuro." });
        Book? book = null;
        if (request.BookId.HasValue)
        {
            book = await _db.Books.FirstOrDefaultAsync(b => b.Id == request.BookId && b.UserId == uid);
            if (book is null) return NotFound(new { message = "Livro não encontrado." });
            if (book.TotalPages.HasValue && (book.CurrentPage ?? 0) + request.PagesRead > book.TotalPages.Value)
                return BadRequest(new { message = "O registro ultrapassa o total de páginas do livro." });
            book.CurrentPage = (book.CurrentPage ?? 0) + request.PagesRead;
            book.Status = "Lendo"; book.StartedAt ??= DateTime.UtcNow;
            if (book.TotalPages.HasValue && book.CurrentPage.Value >= book.TotalPages.Value) { book.Status = "Concluído"; book.FinishedAt = DateTime.UtcNow; }
        }
        var activity = await _db.ReadingActivities.FirstOrDefaultAsync(a => a.UserId == uid && a.ActivityDate == today);
        if (activity is null) { activity = new ReadingActivity { UserId = uid, ActivityDate = today }; _db.ReadingActivities.Add(activity); }
        activity.PagesRead += request.PagesRead; activity.BookId = request.BookId ?? activity.BookId;
        await _db.SaveChangesAsync();
        return Ok(new { activity.ActivityDate, activity.PagesRead, book });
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
