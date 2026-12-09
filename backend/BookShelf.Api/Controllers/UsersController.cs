
using System.Security.Claims;
using System.Text;
using BookShelf.Api.DTOs;
using BookShelf.Domain.Entities;
using BookShelf.Infrastructure.Data;
using BookShelf.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Api.Controllers;

[ApiController]
[Route("api/users")]
public class UsersController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly PasswordService _passwordService;

    public UsersController(
        ApplicationDbContext context,
        PasswordService passwordService)
    {
        _context = context;
        _passwordService = passwordService;
    }

    // CADASTRAR USUÁRIO
    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreateUserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var name = request.Name.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest(new
            {
                message = "O nome é obrigatório."
            });
        }

        if (Encoding.UTF8.GetByteCount(request.Password) > 72)
        {
            return BadRequest(new
            {
                message = "A senha não pode ultrapassar 72 bytes."
            });
        }

        var emailExists = await _context.Users
            .AnyAsync(u => u.Email == email);

        if (emailExists)
        {
            return Conflict(new
            {
                message = "Este e-mail já está cadastrado."
            });
        }

        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email,
            PasswordHash = _passwordService.HashPassword(
                request.Password
            ),
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(user);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return Conflict(new
            {
                message = "Não foi possível cadastrar. Verifique se o e-mail já está em uso."
            });
        }

        return CreatedAtAction(
            nameof(GetById),
            new { id = user.Id },
            new
            {
                user.Id,
                user.Name,
                user.Email,
                user.CreatedAt
            }
        );
    }

    // BUSCAR USUÁRIO AUTENTICADO
    [Authorize]
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var authenticatedUserId = User.FindFirstValue(
            ClaimTypes.NameIdentifier
        );

        if (!Guid.TryParse(authenticatedUserId, out var userId))
            return Unauthorized();

        if (id != userId)
            return Forbid();

        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.Id,
                u.Name,
                u.Email,
                u.CreatedAt
            })
            .FirstOrDefaultAsync();

        if (user is null)
        {
            return NotFound(new
            {
                message = "Usuário não encontrado."
            });
        }

        return Ok(user);
    }

    // ATUALIZAR PERFIL DO USUÁRIO AUTENTICADO
    [Authorize]
    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(
        [FromBody] UpdateUserProfileRequest request)
    {
        var authenticatedUserId = User.FindFirstValue(
            ClaimTypes.NameIdentifier
        );

        if (!Guid.TryParse(authenticatedUserId, out var userId))
            return Unauthorized();

        var name = request.Name.Trim();
        var email = request.Email.Trim().ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest(new
            {
                message = "O nome é obrigatório."
            });
        }

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user is null)
        {
            return NotFound(new
            {
                message = "Usuário não encontrado."
            });
        }

        var emailExists = await _context.Users
            .AnyAsync(u => u.Email == email && u.Id != userId);

        if (emailExists)
        {
            return Conflict(new
            {
                message = "Este e-mail já está sendo utilizado."
            });
        }

        user.Name = name;
        user.Email = email;

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return Conflict(new
            {
                message = "Não foi possível atualizar. Verifique se o e-mail já está em uso."
            });
        }

        return Ok(new
        {
            message = "Perfil atualizado com sucesso.",
            user.Id,
            user.Name,
            user.Email,
            user.CreatedAt
        });
    }
}

// DTO PARA ATUALIZAÇÃO DO PERFIL
public class UpdateUserProfileRequest
{
    [System.ComponentModel.DataAnnotations.Required]
    [System.ComponentModel.DataAnnotations.MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    [System.ComponentModel.DataAnnotations.EmailAddress]
    [System.ComponentModel.DataAnnotations.MaxLength(150)]
    public string Email { get; set; } = string.Empty;
}