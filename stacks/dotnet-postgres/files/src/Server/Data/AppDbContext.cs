using Microsoft.EntityFrameworkCore;

namespace {{SLUG_PASCAL}}.Server.Data;

/// <summary>
/// The only DbContext. Each feature adds its DbSet and its entity configuration
/// (an IEntityTypeConfiguration in the feature folder); ApplyConfigurationsFromAssembly picks them up.
/// Schema changes are new migrations: dotnet ef migrations add &lt;Name&gt; --project src/Server.
/// </summary>
internal sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
