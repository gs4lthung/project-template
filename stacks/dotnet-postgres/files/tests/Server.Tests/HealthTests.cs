using System.Net;

namespace {{SLUG_PASCAL}}.Server.Tests;

/// <summary>Smoke and integration tests through the real HTTP pipeline, with a real PostgreSQL.</summary>
public class HealthTests(PostgresFixture postgres)
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Health_answers_200()
    {
        await using var app = postgres.CreateApp();

        var response = await app.CreateClient().GetAsync(new Uri("/health", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Ready_answers_200_when_the_database_answers()
    {
        await using var app = postgres.CreateApp();

        var response = await app.CreateClient().GetAsync(new Uri("/health/ready", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Ready_answers_503_when_the_database_is_down()
    {
        await using var app = PostgresFixture.CreateAppWithoutDatabase();

        var response = await app.CreateClient().GetAsync(new Uri("/health/ready", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_route_is_404_problem_json()
    {
        await using var app = postgres.CreateApp();

        var response = await app.CreateClient().GetAsync(new Uri("/does-not-exist", UriKind.Relative), Cancel);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Every_response_has_the_security_headers()
    {
        await using var app = postgres.CreateApp();

        var response = await app.CreateClient().GetAsync(new Uri("/health", UriKind.Relative), Cancel);

        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Contains("no-store", response.Headers.CacheControl?.ToString(), StringComparison.Ordinal);
    }
}
