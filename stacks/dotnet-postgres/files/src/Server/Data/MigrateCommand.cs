using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace {{SLUG_PASCAL}}.Server.Data;

/// <summary>
/// <c>migrate</c>: run as the database owner in a one-off container before the server starts (docker-compose.yml).
/// Applies EF migrations, then makes sure the server's own login exists with least privilege. The server connects as
/// that login, so a bug or an injected query in it cannot change the schema, own a table, or drop one.
/// </summary>
internal static class MigrateCommand
{
    public const string Name = "migrate";

    /// <summary>The server's login. Fixed, so grants and docs name one role.</summary>
    public const string AppRole = "{{SLUG_SNAKE}}_app";

    public const string AppPasswordKey = "Database:AppPassword";

    /// <summary>Long enough that guessing is hopeless; .env.example suggests `openssl rand -hex 32` (64 characters).</summary>
    public const int MinimumPasswordLength = 32;

    public static bool Matches(string[] args) => args.Length > 0 && args[0] == Name;

    public static async Task<int> RunAsync(IServiceProvider services, IConfiguration configuration, TextWriter error, CancellationToken cancellationToken)
    {
        var password = configuration[AppPasswordKey];
        // The .env.example placeholders ("change-me-…") are long enough to pass the length check, and public.
        if (string.IsNullOrEmpty(password) || password.Length < MinimumPasswordLength
            || password.StartsWith("change-me", StringComparison.OrdinalIgnoreCase))
        {
            // The value itself is never printed: it is a secret.
            await error.WriteLineAsync($"Set {AppPasswordKey} (APP_DB_PASSWORD in .env) to at least {MinimumPasswordLength} random characters, not the example value: openssl rand -hex 32.");
            return 2;
        }
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync(cancellationToken);
        await EnsureAppRoleAsync(db.Database.GetConnectionString() ?? "", password, cancellationToken);
        await error.WriteLineAsync($"Migrations applied; login {AppRole} has read and write on the tables, no schema changes.");
        return 0;
    }

    /// <summary>
    /// Creates the login if missing, sets its password (so rotating it is: change APP_DB_PASSWORD, run migrate), and
    /// grants least privilege on every table that exists now. Safe to run again; run after every migration, so new
    /// tables get their grants. <paramref name="role"/> is only for tests (roles are shared by all databases of a
    /// PostgreSQL server); production uses <see cref="AppRole"/>.
    /// </summary>
    public static async Task EnsureAppRoleAsync(string ownerConnectionString, string password, CancellationToken cancellationToken, string role = AppRole)
    {
        await using var connection = new NpgsqlConnection(ownerConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        // Role and password reach the server as parameters, never spliced into SQL text. CREATE and ALTER ROLE take no
        // parameters, so transaction-local settings carry them into the block, which quotes them with format(%I, %L).
        await using (var carry = new NpgsqlCommand("SELECT set_config('deploy.app_role', $1, true), set_config('deploy.app_password', $2, true)", connection, transaction))
        {
            carry.Parameters.Add(new NpgsqlParameter { Value = role });
            carry.Parameters.Add(new NpgsqlParameter { Value = password });
            await carry.ExecuteNonQueryAsync(cancellationToken);
        }
        await using (var setup = new NpgsqlCommand(SetupSql, connection, transaction))
        {
            await setup.ExecuteNonQueryAsync(cancellationToken);
        }
        await transaction.CommitAsync(cancellationToken);
    }

    /// <summary>
    /// An append-only table (an audit log): add a line after the grants, for example
    /// <c>EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM %I', r);</c>. Without those rights, and
    /// not being the owner, the login can neither change rows nor disable a trigger that guards them.
    /// </summary>
    private const string SetupSql = """
        DO $$
        DECLARE
            r text := current_setting('deploy.app_role');
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
                EXECUTE format('CREATE ROLE %I LOGIN', r);
            END IF;
            -- Never more than a plain login, whatever was set before.
            EXECUTE format('ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
                r, current_setting('deploy.app_password'));
            EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), r);
            -- Use the schema, never create in it.
            EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', r);
            EXECUTE format('REVOKE CREATE ON SCHEMA public FROM %I', r);
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', r);
            EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', r);
            -- Migrations are the owner's business; the server only reads the history, to refuse starting on a database
            -- that is behind its code (SchemaCheck). No migration yet: no history table yet.
            IF to_regclass('public."__EFMigrationsHistory"') IS NOT NULL THEN
                EXECUTE format('REVOKE ALL ON "__EFMigrationsHistory" FROM %I', r);
                EXECUTE format('GRANT SELECT ON "__EFMigrationsHistory" TO %I', r);
            END IF;
        END $$;
        """;
}
