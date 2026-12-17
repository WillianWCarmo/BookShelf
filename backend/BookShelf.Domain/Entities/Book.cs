namespace BookShelf.Domain.Entities;

public class Book
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public User User { get; set; } = null!;

    public string Title { get; set; } = string.Empty;

    public string Author { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string? CoverUrl { get; set; }

    public string? Genre { get; set; }

    public string Status { get; set; } = "Quero ler";

    public int? Rating { get; set; }

    public decimal? Price { get; set; }

    public bool IsFavorite { get; set; }

    public bool IsWishlist { get; set; }

    // Progresso de leitura
    public int? TotalPages { get; set; }

    public int? CurrentPage { get; set; }

    public DateTime? StartedAt { get; set; }

    public DateTime? FinishedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Percentual de progresso (0-100). Retorna null se não houver páginas definidas.
    /// </summary>
    public double? ProgressPercent
    {
        get
        {
            if (TotalPages is null or <= 0 || CurrentPage is null)
                return null;

            var percent = (double)CurrentPage.Value / TotalPages.Value * 100;
            return Math.Clamp(percent, 0, 100);
        }
    }
}
