using BookShelf.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BookShelf.Infrastructure.Data.Migrations;

public partial class AddReadingTrackerAndCollection : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<decimal>(name: "Price", table: "Books", type: "numeric(10,2)", nullable: true);
        migrationBuilder.AddColumn<bool>(name: "IsFavorite", table: "Books", type: "boolean", nullable: false, defaultValue: false);
        migrationBuilder.AddColumn<bool>(name: "IsWishlist", table: "Books", type: "boolean", nullable: false, defaultValue: false);
        migrationBuilder.CreateTable(name: "ReadingActivities", columns: table => new
        {
            Id = table.Column<Guid>(type: "uuid", nullable: false),
            UserId = table.Column<Guid>(type: "uuid", nullable: false),
            BookId = table.Column<Guid>(type: "uuid", nullable: true),
            ActivityDate = table.Column<DateOnly>(type: "date", nullable: false),
            PagesRead = table.Column<int>(type: "integer", nullable: false),
            CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
        }, constraints: table =>
        {
            table.PrimaryKey("PK_ReadingActivities", x => x.Id);
            table.ForeignKey("FK_ReadingActivities_Users_UserId", x => x.UserId, "Users", "Id", onDelete: ReferentialAction.Cascade);
            table.ForeignKey("FK_ReadingActivities_Books_BookId", x => x.BookId, "Books", "Id", onDelete: ReferentialAction.SetNull);
        });
        migrationBuilder.CreateTable(name: "ReadingGoals", columns: table => new
        {
            Id = table.Column<Guid>(type: "uuid", nullable: false),
            UserId = table.Column<Guid>(type: "uuid", nullable: false),
            Year = table.Column<int>(type: "integer", nullable: false),
            AnnualBooksTarget = table.Column<int>(type: "integer", nullable: false),
            DailyPagesTarget = table.Column<int>(type: "integer", nullable: false),
            MonthlyPagesTarget = table.Column<int>(type: "integer", nullable: false)
        }, constraints: table =>
        {
            table.PrimaryKey("PK_ReadingGoals", x => x.Id);
            table.ForeignKey("FK_ReadingGoals_Users_UserId", x => x.UserId, "Users", "Id", onDelete: ReferentialAction.Cascade);
        });
        migrationBuilder.CreateIndex(name: "IX_ReadingActivities_UserId_ActivityDate", table: "ReadingActivities", columns: new[] { "UserId", "ActivityDate" }, unique: true);
        migrationBuilder.CreateIndex(name: "IX_ReadingActivities_BookId", table: "ReadingActivities", column: "BookId");
        migrationBuilder.CreateIndex(name: "IX_ReadingGoals_UserId_Year", table: "ReadingGoals", columns: new[] { "UserId", "Year" }, unique: true);
    }
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable("ReadingActivities"); migrationBuilder.DropTable("ReadingGoals");
        migrationBuilder.DropColumn(name: "Price", table: "Books"); migrationBuilder.DropColumn(name: "IsFavorite", table: "Books"); migrationBuilder.DropColumn(name: "IsWishlist", table: "Books");
    }
}
