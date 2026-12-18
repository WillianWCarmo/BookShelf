using System.Net.Http.Json;
using System.Text.Json.Serialization;

namespace BookShelf.Api.Services;

public class OpenLibraryService
{
    private readonly HttpClient _httpClient;

    public OpenLibraryService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<object>> SearchAsync(
        string query,
        int maxResults = 12,
        CancellationToken cancellationToken = default)
    {
        var encodedQuery = Uri.EscapeDataString(query.Trim());
        var limit = Math.Clamp(maxResults, 1, 40);

        // Campos explicitamente solicitados para reduzir payload e garantir cover_i
        var url =
            $"https://openlibrary.org/search.json?q={encodedQuery}" +
            $"&limit={limit}" +
            "&fields=key,title,author_name,first_publish_year,cover_i,isbn,cover_edition_key,publisher,language,number_of_pages_median,subject";

        var response = await _httpClient.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();

        var data = await response.Content.ReadFromJsonAsync<OpenLibraryResponse>(
            cancellationToken: cancellationToken);

        if (data?.Docs is null || data.Docs.Count == 0)
            return new List<object>();

        return data.Docs
            .Where(b => !string.IsNullOrWhiteSpace(b.Title))
            .Select(book =>
            {
                var coverUrl = BuildCoverUrl(book);
                var isbn = book.Isbn?.FirstOrDefault(i => !string.IsNullOrWhiteSpace(i));

                return (object)new
                {
                    title = book.Title?.Trim(),
                    author = book.AuthorName?.FirstOrDefault() ?? "Autor desconhecido",
                    year = book.FirstPublishYear,
                    coverUrl,
                    isbn,
                    publisher = book.Publisher?.FirstOrDefault(),
                    pages = book.NumberOfPagesMedian,
                    genre = InferGenre(book.Subject) ?? "Literatura geral"
                };
            })
            .ToList();
    }

    /// <summary>
    /// Constrói a melhor URL de capa disponível.
    /// Prioridade: cover_i (alta qualidade) → ISBN → cover_edition_key.
    /// Usa tamanho L (large) para melhor visualização nos cards.
    /// </summary>
    private static string? InferGenre(List<string>? subjects)
    {
        if (subjects is null || subjects.Count == 0) return null;
        var values = string.Join(" ", subjects.Take(8)).ToLowerInvariant();
        if (values.Contains("fantasy") || values.Contains("fantasia")) return "Fantasia";
        if (values.Contains("science fiction") || values.Contains("ficção científica")) return "Ficção científica";
        if (values.Contains("romance")) return "Romance";
        if (values.Contains("mystery") || values.Contains("detective")) return "Mistério";
        if (values.Contains("horror") || values.Contains("terror")) return "Terror";
        if (values.Contains("biography") || values.Contains("autobiography")) return "Biografia";
        if (values.Contains("history") || values.Contains("história")) return "História";
        if (values.Contains("psychology") || values.Contains("psicologia")) return "Psicologia";
        if (values.Contains("self-help") || values.Contains("personal development")) return "Desenvolvimento pessoal";
        if (values.Contains("poetry") || values.Contains("poesia")) return "Poesia";
        if (values.Contains("children") || values.Contains("juvenile")) return "Infantil e juvenil";
        return null;
    }

    private static string? BuildCoverUrl(OpenLibraryBook book)
    {
        // 1. Cover ID (mais confiável e de melhor qualidade)
        if (book.CoverId is > 0)
        {
            return $"https://covers.openlibrary.org/b/id/{book.CoverId}-L.jpg";
        }

        // 2. ISBN
        var isbn = book.Isbn?.FirstOrDefault(i =>
            !string.IsNullOrWhiteSpace(i) &&
            (i.Length == 10 || i.Length == 13));

        if (!string.IsNullOrWhiteSpace(isbn))
        {
            return $"https://covers.openlibrary.org/b/isbn/{isbn}-L.jpg";
        }

        // 3. Edition key (OLID)
        if (!string.IsNullOrWhiteSpace(book.CoverEditionKey))
        {
            return $"https://covers.openlibrary.org/b/olid/{book.CoverEditionKey}-L.jpg";
        }

        return null;
    }

    private class OpenLibraryResponse
    {
        [JsonPropertyName("docs")]
        public List<OpenLibraryBook>? Docs { get; set; }
    }

    private class OpenLibraryBook
    {
        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("author_name")]
        public List<string>? AuthorName { get; set; }

        [JsonPropertyName("first_publish_year")]
        public int? FirstPublishYear { get; set; }

        [JsonPropertyName("cover_i")]
        public int? CoverId { get; set; }

        [JsonPropertyName("isbn")]
        public List<string>? Isbn { get; set; }

        [JsonPropertyName("cover_edition_key")]
        public string? CoverEditionKey { get; set; }

        [JsonPropertyName("publisher")]
        public List<string>? Publisher { get; set; }

        [JsonPropertyName("number_of_pages_median")]
        public int? NumberOfPagesMedian { get; set; }

        [JsonPropertyName("subject")]
        public List<string>? Subject { get; set; }
    }
}
