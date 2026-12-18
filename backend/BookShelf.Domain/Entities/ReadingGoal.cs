namespace BookShelf.Domain.Entities;

public class ReadingGoal
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public int Year { get; set; }
    public int AnnualBooksTarget { get; set; } = 12;
    public int DailyPagesTarget { get; set; } = 20;
    public int MonthlyPagesTarget { get; set; } = 600;
}
