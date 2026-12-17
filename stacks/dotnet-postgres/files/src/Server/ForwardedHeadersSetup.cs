using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace {{SLUG_PASCAL}}.Server;

/// <summary>
/// Which proxies may set X-Forwarded-For and X-Forwarded-Proto. In production Caddy runs on the host and reaches the
/// container through Docker's port mapping, so requests arrive from the gateway of the Compose network
/// (docker-compose.yml fixes it). Only that address is trusted: another container on the same network (db) has a
/// different address and cannot fake the client IP or the scheme. Without the setting (development, tests) the
/// ASP.NET Core default applies: loopback only.
/// </summary>
internal static class ForwardedHeadersSetup
{
    public const string KnownProxiesKey = "ForwardedHeaders:KnownProxies";

    /// <summary>Parses a comma-separated list of IP addresses. An invalid entry stops the app at startup.</summary>
    public static IReadOnlyList<IPAddress> ParseKnownProxies(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return [];
        }
        var parts = value.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        return [.. parts.Select(part => IPAddress.TryParse(part, out var address)
            ? address
            : throw new InvalidOperationException($"{KnownProxiesKey} has an invalid IP address: '{part}'."))];
    }

    public static void Apply(ForwardedHeadersOptions options, IReadOnlyList<IPAddress> knownProxies)
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        if (knownProxies.Count == 0)
        {
            return;
        }
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
        foreach (var address in knownProxies)
        {
            options.KnownProxies.Add(address);
        }
    }
}
