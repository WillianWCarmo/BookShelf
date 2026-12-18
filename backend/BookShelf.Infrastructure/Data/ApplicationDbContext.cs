
using BookShelf.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace BookShelf.Infrastructure.Data;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();

    public DbSet<Book> Books => Set<Book>();

    public DbSet<Review> Reviews => Set<Review>();

    public DbSet<ReadingActivity> ReadingActivities => Set<ReadingActivity>();

    public DbSet<ReadingGoal> ReadingGoals => Set<ReadingGoal>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Usuários
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(u => u.Id);

            entity.Property(u => u.Name)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(u => u.Email)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(u => u.PasswordHash)
                .IsRequired()
                .HasMaxLength(255);

            entity.HasIndex(u => u.Email)
                .IsUnique();
        });

        // Livros
        modelBuilder.Entity<Book>(entity =>
        {
            entity.HasKey(b => b.Id);

            entity.Property(b => b.Title)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(b => b.Author)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(b => b.Genre)
                .HasMaxLength(100);

            entity.Property(b => b.Status)
                .IsRequired()
                .HasMaxLength(50);

            entity.Property(b => b.Price).HasPrecision(10, 2);

            entity.HasOne(b => b.User)
                .WithMany(u => u.Books)
                .HasForeignKey(b => b.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Registro de leitura diária
        modelBuilder.Entity<ReadingActivity>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.HasIndex(a => new { a.UserId, a.ActivityDate });
            entity.Property(a => a.Notes).HasMaxLength(1000);
            entity.Property(a => a.ActivityDate).HasColumnType("date");
            entity.HasOne(a => a.User).WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(a => a.Book).WithMany().HasForeignKey(a => a.BookId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ReadingGoal>(entity =>
        {
            entity.HasKey(g => g.Id);
            entity.HasIndex(g => new { g.UserId, g.Year }).IsUnique();
            entity.HasOne(g => g.User).WithMany().HasForeignKey(g => g.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        // Avaliações
        modelBuilder.Entity<Review>(entity =>
        {
            entity.HasKey(r => r.Id);

            entity.HasIndex(r => new { r.BookId, r.UserId })
                .IsUnique();

            entity.Property(r => r.Comment)
                .HasMaxLength(1000);

            entity.HasOne(r => r.Book)
                .WithMany()
                .HasForeignKey(r => r.BookId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.ToTable(t =>
                t.HasCheckConstraint(
                    "CK_Reviews_Rating",
                    "\"Rating\" >= 1 AND \"Rating\" <= 5"));
        });
    }
}
