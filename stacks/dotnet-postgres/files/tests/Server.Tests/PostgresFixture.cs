using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof({{SLUG_PASCAL}}.Server.Tests.PostgresFixture))]

namespace {{SLUG_PASCAL}}.Server.Tests;

/// <summary>
/// One real PostgreSQL in Docker for the whole test run (same major version as docker-compose.yml).
/// Each test that writes data creates its own database with <see cref="CreateApp"/>, so tests never share rows.
/// </summary>
public sealed class PostgresFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:18-alpine").Build();
    private int _databaseCount;

    public async ValueTask InitializeAsync() => await _container.StartAsync();

    public async ValueTask DisposeAsync() => await _container.DisposeAsync();

    /// <summary>Starts the app against a new empty database. Migrations run at startup, as in production.</summary>
    public WebApplicationFactory<Program> CreateApp(params (string Key, string Value)[] settings)
    {
        var database = $"test_{Interlocked.Increment(ref _databaseCount)}";
        var connectionString = new Npgsql.NpgsqlConnectionStringBuilder(_container.GetConnectionString())
        {
            Database = database,
            // Each test has its own database, so a connection pool would keep idle connections open per test until
            // PostgreSQL's limit (100) is hit ("53300: too many clients") once the suite is large enough.
            Pooling = false,
        }.ConnectionString;
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", connectionString);
            foreach (var (key, value) in settings)
            {
                builder.UseSetting(key, value);
            }
        });
    }

    /// <summary>The same app with a database that cannot be reached, to test failure paths.</summary>
    public static WebApplicationFactory<Program> CreateAppWithoutDatabase() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", "Host=127.0.0.1;Port=1;Database=none;Username=none;Timeout=1");
            builder.UseSetting("Database:MigrateOnStartup", "false");
        });
}
