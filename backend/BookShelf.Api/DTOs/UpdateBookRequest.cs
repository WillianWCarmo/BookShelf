using System.ComponentModel.DataAnnotations;

namespace BookShelf.Api.DTOs;

public class UpdateBookRequest
{
    [Required(ErrorMessage = "O título é obrigatório.")]
    [MaxLength(200, ErrorMessage = "O título deve ter no máximo 200 caracteres.")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "O autor é obrigatório.")]
    [MaxLength(150, ErrorMessage = "O autor deve ter no máximo 150 caracteres.")]
    public string Author { get; set; } = string.Empty;

    [MaxLength(1000, ErrorMessage = "A descrição deve ter no máximo 1000 caracteres.")]
    public string? Description { get; set; }

    [MaxLength(500, ErrorMessage = "A URL da capa deve ter no máximo 500 caracteres.")]
    public string? CoverUrl { get; set; }

    [MaxLength(100, ErrorMessage = "O gênero deve ter no máximo 100 caracteres.")]
    public string? Genre { get; set; }

    [Required(ErrorMessage = "O status é obrigatório.")]
    [RegularExpression(
        "^(Quero ler|Lendo|Concluído|Pausado|Abandonado)$",
        ErrorMessage = "Status inválido."
    )]
    public string Status { get; set; } = "Quero ler";

    [Range(1, 5, ErrorMessage = "A avaliação deve ser entre 1 e 5.")]
    public int? Rating { get; set; }

    [Range(0, 1000000, ErrorMessage = "O preço deve ser positivo.")]
    public decimal? Price { get; set; }

    public bool? IsFavorite { get; set; }

    public bool? IsWishlist { get; set; }

    [Range(1, 100000, ErrorMessage = "O número de páginas deve ser positivo.")]
    public int? TotalPages { get; set; }

    [Range(0, 100000, ErrorMessage = "A página atual deve ser válida.")]
    public int? CurrentPage { get; set; }

    public DateTime? StartedAt { get; set; }

    public DateTime? FinishedAt { get; set; }
}
