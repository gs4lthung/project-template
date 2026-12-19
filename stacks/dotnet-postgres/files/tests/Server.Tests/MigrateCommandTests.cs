using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using {{SLUG_PASCAL}}.Server.Data;

namespace {{SLUG_PASCAL}}.Server.Tests;

/// <summary>
/// The server's own database login, created by `migrate`: least privilege, reads and writes tables, cannot change the
/// schema. Roles are shared by every database of the test PostgreSQL, so each test uses its own role name. The template
/// has no tables of its own, so each test creates <c>items</c> as the owner (as a migration would).
/// </summary>
public class MigrateCommandTests(PostgresFixture postgres)
{
    private const string Password = "a-test-password-of-at-least-32-characters";

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task The_login_reads_and_writes_tables_but_not_the_schema()
    {
        var (_, app) = await SetUpAsync("tables");
        await using var connection = await OpenAsync(app);

        await ExecuteAsync(connection, "INSERT INTO items (name) VALUES ('a')");
        await ExecuteAsync(connection, "UPDATE items SET name = 'b'");
        Assert.Equal("b", await ScalarAsync<string>(connection, "SELECT name FROM items"));
        await ExecuteAsync(connection, "DELETE FROM items");

        foreach (var sql in new[]
        {
            "CREATE TABLE sneaky (id int)",
            "DROP TABLE items",
            "ALTER TABLE items ADD COLUMN x int",
            "TRUNCATE items",
        })
        {
            var refused = await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(connection, sql));
            Assert.True(refused.SqlState is PostgresErrorCodes.InsufficientPrivilege, $"{sql}: {refused.SqlState}");
        }
    }

    [Fact]
    public async Task The_login_only_reads_the_migration_history()
    {
        var (owner, app) = await SetUpAsync("history", withHistory: true);
        await using var connection = await OpenAsync(app);

        Assert.Equal(0L, await ScalarAsync<long>(connection, "SELECT count(*) FROM \"__EFMigrationsHistory\""));
        foreach (var sql in new[] { "INSERT INTO \"__EFMigrationsHistory\" VALUES ('x', 'y')", "DELETE FROM \"__EFMigrationsHistory\"" })
        {
            var refused = await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(connection, sql));
            Assert.True(refused.SqlState is PostgresErrorCodes.InsufficientPrivilege, $"{sql}: {refused.SqlState}");
        }
        await using var check = await OpenAsync(owner);
        Assert.Equal(0L, await ScalarAsync<long>(check, "SELECT count(*) FROM \"__EFMigrationsHistory\""));
    }

    [Fact]
    public async Task The_login_is_a_plain_login()
    {
        var (owner, app) = await SetUpAsync("plain");
        await using var connection = await OpenAsync(owner);
        var role = new NpgsqlConnectionStringBuilder(app).Username;

        await using var query = new NpgsqlCommand(
            "SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname = $1", connection)
        {
            Parameters = { new() { Value = role } },
        };
        await using var reader = await query.ExecuteReaderAsync(Cancel);
        Assert.True(await reader.ReadAsync(Cancel));
        Assert.Equal([false, false, false, false, false], Enumerable.Range(0, 5).Select(reader.GetBoolean));
        await reader.CloseAsync();
        await using var owned = new NpgsqlCommand("SELECT count(*) FROM pg_tables WHERE tableowner = $1", connection) { Parameters = { new() { Value = role } } };
        Assert.Equal(0L, await owned.ExecuteScalarAsync(Cancel));
    }

    [Fact]
    public async Task Running_again_rotates_the_password()
    {
        var (owner, app) = await SetUpAsync("rotate");
        var role = new NpgsqlConnectionStringBuilder(app).Username ?? "";
        const string newPassword = "another-test-password-of-32-characters-or-more";

        await MigrateCommand.EnsureAppRoleAsync(owner, newPassword, Cancel, role);

        var old = await Assert.ThrowsAsync<PostgresException>(() => OpenAsync(app));
        Assert.Equal(PostgresErrorCodes.InvalidPassword, old.SqlState);
        await using var connection = await OpenAsync(WithLogin(owner, role, newPassword));
        Assert.Equal(1, await ScalarAsync<int>(connection, "SELECT 1"));
    }

    [Fact]
    public async Task Names_and_passwords_are_quoted_not_spliced_into_sql()
    {
        var (owner, _) = await SetUpAsync("quoting");
        const string role = "test\"; DROP TABLE items; --";
        const string password = "x'; DROP TABLE items; -- and long enough";

        await MigrateCommand.EnsureAppRoleAsync(owner, password, Cancel, role);

        await using var connection = await OpenAsync(WithLogin(owner, role, password));
        Assert.Equal(0L, await ScalarAsync<long>(connection, "SELECT count(*) FROM items")); // the table is still there
    }

    [Fact]
    public async Task The_app_runs_as_its_login()
    {
        var (_, app) = await SetUpAsync("app");
        await using var factory = postgres.CreateApp(("ConnectionStrings:Default", app), ("Database:MigrateOnStartup", "false"));

        var ready = await factory.CreateClient().GetAsync(new Uri("/health/ready", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
    }

    [Fact]
    public async Task The_server_starts_when_the_database_cannot_be_asked()
    {
        // Unreachable database: start anyway, /health/ready reports it (a slow database at boot must not crash-loop).
        await using var factory = PostgresFixture.CreateAppWithoutDatabase();

        var ready = await factory.CreateClient().GetAsync(new Uri("/health/ready", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, ready.StatusCode);
    }

    [Fact]
    public void A_database_behind_the_code_is_explained()
    {
        var message = SchemaCheck.Message(["20260101000000_AddItems"]);

        Assert.Contains("1 migration(s) not applied (20260101000000_AddItems)", message, StringComparison.Ordinal);
        Assert.Contains("Run deploy/deploy.sh", message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short-password")]
    [InlineData("change-me-to-another-long-random-password")] // the .env.example value: long enough, but public
    public async Task Migrate_refuses_a_missing_or_short_password(string? password)
    {
        await using var factory = postgres.CreateApp();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection([new(MigrateCommand.AppPasswordKey, password)]).Build();
        using var error = new StringWriter();

        var exit = await MigrateCommand.RunAsync(factory.Services, configuration, error, Cancel);

        Assert.Equal(2, exit);
        Assert.Contains("APP_DB_PASSWORD", error.ToString(), StringComparison.Ordinal);
        if (!string.IsNullOrEmpty(password))
        {
            Assert.DoesNotContain(password, error.ToString(), StringComparison.Ordinal); // never print the secret
        }
    }

    [Fact]
    public async Task Migrate_applies_migrations_and_sets_up_the_login()
    {
        // As in production: the command runs on its own against an empty database (here: a new database name), not
        // inside a running server.
        await using var factory = postgres.CreateApp();
        var empty = new NpgsqlConnectionStringBuilder(await OwnerConnectionStringAsync(factory)) { Database = $"migrate_{Guid.NewGuid():N}" }.ConnectionString;
        await using var services = new ServiceCollection().AddDbContext<AppDbContext>(options => options.UseNpgsql(empty)).BuildServiceProvider();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection([new(MigrateCommand.AppPasswordKey, Password)]).Build();
        using var error = new StringWriter();

        var exit = await MigrateCommand.RunAsync(services, configuration, error, Cancel);

        Assert.Equal(0, exit);
        await using (var scope = services.CreateAsyncScope())
        {
            Assert.Empty(await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.GetPendingMigrationsAsync(Cancel));
        }
        Assert.DoesNotContain(Password, error.ToString(), StringComparison.Ordinal);
        await using var connection = await OpenAsync(WithLogin(empty, MigrateCommand.AppRole, Password));
        Assert.Equal(1, await ScalarAsync<int>(connection, "SELECT 1"));
    }

    // ---- Helpers ----

    /// <summary>
    /// A database with table <c>items</c> (and, if asked, an empty migration history), set up as the owner, and a login
    /// named for this test; returns both connection strings.
    /// </summary>
    private async Task<(string Owner, string App)> SetUpAsync(string name, bool withHistory = false)
    {
        await using var factory = postgres.CreateApp();
        var owner = await OwnerConnectionStringAsync(factory);
        await using (var connection = await OpenAsync(owner))
        {
            await ExecuteAsync(connection, "CREATE TABLE IF NOT EXISTS items (id serial PRIMARY KEY, name text)");
            if (withHistory)
            {
                await ExecuteAsync(connection,
                    "CREATE TABLE IF NOT EXISTS \"__EFMigrationsHistory\" (\"MigrationId\" varchar(150) PRIMARY KEY, \"ProductVersion\" varchar(32) NOT NULL)");
            }
        }
        var role = $"test_{name}_{Guid.NewGuid():N}"[..40];
        await MigrateCommand.EnsureAppRoleAsync(owner, Password, Cancel, role);
        return (owner, WithLogin(owner, role, Password));
    }

    /// <summary>Starting the app creates the database and runs migrations (as the container's superuser, like the owner).</summary>
    private static async Task<string> OwnerConnectionStringAsync(WebApplicationFactory<Program> factory)
    {
        _ = factory.Services; // builds the host: migrations run at startup
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        // With no migrations yet, MigrateAsync may not create the database: make sure it exists.
        await db.Database.EnsureCreatedAsync(Cancel);
        return db.Database.GetConnectionString() ?? "";
    }

    private static string WithLogin(string connectionString, string role, string password) =>
        new NpgsqlConnectionStringBuilder(connectionString) { Username = role, Password = password }.ConnectionString;

    private static async Task<NpgsqlConnection> OpenAsync(string connectionString)
    {
        var connection = new NpgsqlConnection(connectionString);
        try
        {
            await connection.OpenAsync(Cancel);
            return connection;
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    private static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
    {
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync(Cancel);
    }

    private static async Task<T> ScalarAsync<T>(NpgsqlConnection connection, string sql)
    {
        await using var command = new NpgsqlCommand(sql, connection);
        return await command.ExecuteScalarAsync(Cancel) is T value ? value : throw new InvalidOperationException($"No {typeof(T).Name} from: {sql}");
    }
}
