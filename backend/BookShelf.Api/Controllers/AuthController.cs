
using System.Text;
using BookShelf.Api.DTOs;
using BookShelf.Api.Services;
using BookShelf.Infrastructure.Data;
using BookShelf.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly PasswordService _passwordService;
    private readonly TokenService _tokenService;

    public AuthController(
        ApplicationDbContext context,
        PasswordService passwordService,
        TokenService tokenService)
    {
        _context = context;
        _passwordService = passwordService;
        _tokenService = tokenService;
    }

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        // Limite de 72 bytes utilizado pelo BCrypt
        if (Encoding.UTF8.GetByteCount(request.Password) > 72)
        {
            return Unauthorized(new
            {
                message = "E-mail ou senha inválidos."
            });
        }

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Email == email);

        // Mensagem genérica para evitar revelar qual dado está incorreto
        if (user is null ||
            !_passwordService.VerifyPassword(
                request.Password,
                user.PasswordHash))
        {
            return Unauthorized(new
            {
                message = "E-mail ou senha inválidos."
            });
        }

        var (token, expiresAt) =
            _tokenService.GenerateToken(user);

        return Ok(new
        {
            message = "Login realizado com sucesso.",
            token,
            expiresAt,
            user = new
            {
                user.Id,
                user.Name,
                user.Email
            }
        });
    }
}