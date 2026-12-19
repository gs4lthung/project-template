using {{SLUG_PASCAL}}.Server;
using {{SLUG_PASCAL}}.Server.Data;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;

// `migrate` applies migrations as the database owner and sets up the server's login, then exits (docker-compose.yml).
// Its argument is not configuration.
var isMigrate = MigrateCommand.Matches(args);
var builder = WebApplication.CreateBuilder(isMigrate ? [] : args);
if (isMigrate)
{
    // The command reports database errors itself in one line; EF's own error log would add dozens.
    builder.Logging.AddFilter("Microsoft.EntityFrameworkCore", LogLevel.Critical);
}

// Configuration is read once at startup; a missing value stops the app with a clear message.
var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:Default is missing. Set ConnectionStrings__Default (see .env.example).");
}

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));
builder.Services.AddHealthChecks().AddDbContextCheck<AppDbContext>(tags: ["ready"]);
builder.Services.AddProblemDetails();
var knownProxies = ForwardedHeadersSetup.ParseKnownProxies(
    builder.Configuration[ForwardedHeadersSetup.KnownProxiesKey]);
builder.Services.Configure<ForwardedHeadersOptions>(options => ForwardedHeadersSetup.Apply(options, knownProxies));
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 64 * 1024);

var app = builder.Build();

if (isMigrate)
{
    return await MigrateCommand.RunAsync(app.Services, app.Configuration, Console.Error, CancellationToken.None);
}

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseSecurityHeaders();

// Liveness: the process answers. Readiness: the database answers too.
app.MapHealthChecks("/health", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });

// Development and tests: one database user, migrations at startup. Production: the `migrate` container does it as the
// owner and the server, connected as its own limited login, has this off (docker-compose.yml).
if (app.Configuration.GetValue("Database:MigrateOnStartup", defaultValue: true))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}
else
{
    // Not migrating here: refuse a database that is behind the code (migrate skipped), rather than fail request by request.
    await using var scope = app.Services.CreateAsyncScope();
    var pending = await SchemaCheck.PendingAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>(), CancellationToken.None);
    if (pending is null)
    {
        SchemaCheck.CouldNotCheck(app.Logger);
    }
    else if (pending.Count > 0)
    {
        throw new InvalidOperationException(SchemaCheck.Message(pending));
    }
}

await app.RunAsync();
return 0;

/// <summary>Entry point, public so that tests can start the app with WebApplicationFactory.</summary>
public partial class Program;
