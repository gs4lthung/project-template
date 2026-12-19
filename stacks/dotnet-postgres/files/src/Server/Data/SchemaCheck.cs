using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace {{SLUG_PASCAL}}.Server.Data;

/// <summary>
/// At startup, when the server does not migrate itself (production: the `migrate` container does), refuse to run on a
/// database that is behind the code, for example after `docker compose up --no-deps server` skipped `migrate`. Better a
/// clear stop than pages failing on missing tables.
/// </summary>
internal static partial class SchemaCheck
{
    /// <summary>
    /// The migrations the database lacks; empty when up to date; null when the database cannot be asked (not reachable,
    /// login missing): then the server starts and <c>/health/ready</c> reports the problem, as before.
    /// </summary>
    public static async Task<IReadOnlyList<string>?> PendingAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        try
        {
            return [.. await db.Database.GetPendingMigrationsAsync(cancellationToken)];
        }
        catch (PostgresException exception) when (exception.SqlState == PostgresErrorCodes.InsufficientPrivilege)
        {
            // The login exists and connects but may not read the history: migrate has not set it up (skipped). Stop,
            // rather than start unchecked.
            throw new InvalidOperationException(
                "The server's database login may not read the migration history, so the schema cannot be checked. Run deploy/deploy.sh.",
                exception);
        }
        catch (Exception exception) when (exception is NpgsqlException || exception.InnerException is NpgsqlException)
        {
            return null;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Could not check the database schema at startup; /health/ready shows whether the database answers.")]
    public static partial void CouldNotCheck(ILogger logger);

    public static string Message(IReadOnlyList<string> pending) =>
        $"The database is behind this server: {pending.Count} migration(s) not applied ({string.Join(", ", pending)}). " +
        "Run deploy/deploy.sh, which migrates before it replaces the server.";
}
