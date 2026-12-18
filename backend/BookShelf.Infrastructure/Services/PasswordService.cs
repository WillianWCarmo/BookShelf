
namespace BookShelf.Infrastructure.Services;

public class PasswordService
{
    // Gera um hash seguro para a senha
    public string HashPassword(string password)
    {
        return BCrypt.Net.BCrypt.HashPassword(password);
    }

    // Verifica se a senha corresponde ao hash armazenado
    public bool VerifyPassword(string password, string passwordHash)
    {
        return BCrypt.Net.BCrypt.Verify(password, passwordHash);
    }
}
