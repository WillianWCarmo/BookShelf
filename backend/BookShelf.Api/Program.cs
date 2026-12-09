
using System.Text;
using System.Threading.RateLimiting;
using BookShelf.Infrastructure.Data;
using BookShelf.Infrastructure.Services;
using BookShelf.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Configuração do banco de dados PostgreSQL
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")
    )
);

// Serviços da aplicação
builder.Services.AddScoped<PasswordService>();
builder.Services.AddScoped<TokenService>();

// Open Library API
builder.Services.AddHttpClient<OpenLibraryService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(12);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("BookShelf/1.0 (personal library app)");
});

// Configuração do JWT
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException(
        "A chave JWT não foi configurada."
    );

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = "BookShelf.Api",

            ValidateAudience = true,
            ValidAudience = "BookShelf.Client",

            ValidateLifetime = true,

            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtKey)
            ),

            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization();

// CORS: permite frontend local e produção
builder.Services.AddCors(options =>
{
    options.AddPolicy("BookShelfFrontend", policy =>
    {
        policy
            .WithOrigins(
                "http://localhost:5500",
                "http://127.0.0.1:5500",
                "http://localhost:8000",
                "http://127.0.0.1:8000",
                "https://projeto-bookshelfv1.vercel.app"
            )
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Rate Limiting
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("login", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey:
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",

            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }
        )
    );

    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";

        await context.HttpContext.Response.WriteAsJsonAsync(
            new
            {
                message = "Muitas tentativas de login. Aguarde um minuto e tente novamente."
            },
            cancellationToken
        );
    };
});

// Serviços da API
builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();
// Aplica automaticamente as migrations no banco de dados
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

    var pendentes = db.Database.GetPendingMigrations().ToList();

    Console.WriteLine("========== BOOKSHELF MIGRATIONS ==========");
    Console.WriteLine($"Migrations pendentes: {pendentes.Count}");

    foreach (var migration in pendentes)
    {
        Console.WriteLine($"Pendente: {migration}");
    }

    db.Database.Migrate();

    Console.WriteLine("Migrations aplicadas com sucesso!");
    Console.WriteLine("==========================================");
}

// Configuração do pipeline HTTP
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseRouting();

// Permite requisições do frontend
app.UseCors("BookShelfFrontend");

// Rate Limiting
app.UseRateLimiter();

// Autenticação antes da autorização
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

// Necessário para WebApplicationFactory nos testes de integração
public partial class Program { }
