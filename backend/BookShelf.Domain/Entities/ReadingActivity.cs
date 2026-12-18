namespace BookShelf.Domain.Entities;

public class ReadingActivity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public Guid? BookId { get; set; }
    public Book? Book { get; set; }
    public DateOnly ActivityDate { get; set; }
    public int PagesRead { get; set; }
    public int? DurationMinutes { get; set; }
    public string? Notes { get; set; }
    public bool IsLegacy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
