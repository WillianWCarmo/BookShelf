using BookShelf.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BookShelf.Infrastructure.Data.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261218000000_AddReadingSessions")]
public partial class AddReadingSessions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Existing daily aggregates are retained and marked as legacy/read-only.
        migrationBuilder.AddColumn<int>(name: "DurationMinutes", table: "ReadingActivities", type: "integer", nullable: true);
        migrationBuilder.AddColumn<string>(name: "Notes", table: "ReadingActivities", type: "character varying(1000)", maxLength: 1000, nullable: true);
        migrationBuilder.AddColumn<bool>(name: "IsLegacy", table: "ReadingActivities", type: "boolean", nullable: false, defaultValue: true);
        migrationBuilder.DropIndex(name: "IX_ReadingActivities_UserId_ActivityDate", table: "ReadingActivities");
        migrationBuilder.CreateIndex(name: "IX_ReadingActivities_UserId_ActivityDate", table: "ReadingActivities", columns: new[] { "UserId", "ActivityDate" });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "IX_ReadingActivities_UserId_ActivityDate", table: "ReadingActivities");
        migrationBuilder.CreateIndex(name: "IX_ReadingActivities_UserId_ActivityDate", table: "ReadingActivities", columns: new[] { "UserId", "ActivityDate" }, unique: true);
        migrationBuilder.DropColumn(name: "DurationMinutes", table: "ReadingActivities");
        migrationBuilder.DropColumn(name: "Notes", table: "ReadingActivities");
        migrationBuilder.DropColumn(name: "IsLegacy", table: "ReadingActivities");
    }
}
