using System.Net;
using Microsoft.AspNetCore.Http;

namespace {{SLUG_PASCAL}}.Server.Tests;

/// <summary>
/// Only the Compose network gateway (Caddy) may set the client IP and scheme; any other sender is ignored.
/// TestServer lets each test choose the address the request comes from.
/// </summary>
public class ForwardedHeadersTests(PostgresFixture postgres)
{
    private const string Gateway = "172.30.250.1";
    private const string OtherContainer = "172.30.250.2";
    private const string Client = "203.0.113.9";

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private static Action<HttpContext> RequestFrom(string sender) => context =>
    {
        context.Request.Path = "/health";
        context.Connection.RemoteIpAddress = IPAddress.Parse(sender);
        context.Request.Headers["X-Forwarded-For"] = Client;
        context.Request.Headers["X-Forwarded-Proto"] = "https";
    };

    [Fact]
    public async Task Headers_from_the_gateway_set_client_ip_and_https()
    {
        await using var app = postgres.CreateApp((ForwardedHeadersSetup.KnownProxiesKey, Gateway));

        var context = await app.Server.SendAsync(RequestFrom(Gateway), Cancel);

        Assert.Equal("https", context.Request.Scheme);
        Assert.Equal(IPAddress.Parse(Client), context.Connection.RemoteIpAddress);
    }

    [Fact]
    public async Task Headers_from_another_container_are_ignored()
    {
        await using var app = postgres.CreateApp((ForwardedHeadersSetup.KnownProxiesKey, Gateway));

        var context = await app.Server.SendAsync(RequestFrom(OtherContainer), Cancel);

        Assert.Equal("http", context.Request.Scheme);
        Assert.Equal(IPAddress.Parse(OtherContainer), context.Connection.RemoteIpAddress);
    }

    [Fact]
    public async Task Without_the_setting_only_loopback_is_trusted()
    {
        await using var app = postgres.CreateApp();

        var fromGateway = await app.Server.SendAsync(RequestFrom(Gateway), Cancel);
        var fromLoopback = await app.Server.SendAsync(RequestFrom("127.0.0.1"), Cancel);

        Assert.Equal("http", fromGateway.Request.Scheme);
        Assert.Equal("https", fromLoopback.Request.Scheme);
    }

    [Theory]
    [InlineData(null, 0)]
    [InlineData("", 0)]
    [InlineData("172.30.250.1", 1)]
    [InlineData(" 172.30.250.1 , ::1 ", 2)]
    public void Known_proxies_are_parsed_from_a_comma_separated_list(string? value, int expected)
    {
        Assert.Equal(expected, ForwardedHeadersSetup.ParseKnownProxies(value).Count);
    }

    [Theory]
    [InlineData("172.30.250.0/24")]
    [InlineData("caddy")]
    public void An_invalid_address_stops_startup_with_a_clear_message(string value)
    {
        var error = Assert.Throws<InvalidOperationException>(() => ForwardedHeadersSetup.ParseKnownProxies(value));

        Assert.Contains(ForwardedHeadersSetup.KnownProxiesKey, error.Message, StringComparison.Ordinal);
    }
}
