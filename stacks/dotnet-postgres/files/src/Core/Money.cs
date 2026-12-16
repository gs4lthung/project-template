namespace {{SLUG_PASCAL}}.Core;

/// <summary>
/// An amount of money in cents. Money is never a double: 0.1 + 0.2 is not 0.3 in floating point.
/// Example of pure logic: no I/O, so it is tested without a database or a web server.
/// </summary>
public readonly record struct Money
{
    public Money(long cents)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(cents);
        Cents = cents;
    }

    public long Cents { get; }

    public static Money FromDollars(decimal dollars)
    {
        if (decimal.Round(dollars, 2) != dollars)
        {
            throw new ArgumentException("Money has at most two decimal places.", nameof(dollars));
        }
        return new Money(checked((long)(dollars * 100)));
    }

    public static Money operator +(Money left, Money right) => new(checked(left.Cents + right.Cents));

    public static Money Add(Money left, Money right) => left + right;

    /// <summary>
    /// Splits the amount into <paramref name="parts"/> shares that differ by at most one cent and add up to the
    /// original amount. The first shares get the leftover cents.
    /// </summary>
    public IReadOnlyList<Money> Split(int parts)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(parts);
        var share = Cents / parts;
        var leftover = Cents % parts;
        return [.. Enumerable.Range(0, parts).Select(index => new Money(share + (index < leftover ? 1 : 0)))];
    }

    public override string ToString() => (Cents / 100m).ToString("C", System.Globalization.CultureInfo.GetCultureInfo("en-US"));
}
