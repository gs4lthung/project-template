namespace {{SLUG_PASCAL}}.Core.Tests;

public class MoneyTests
{
    [Fact]
    public void FromDollars_keeps_cents_exact()
    {
        Assert.Equal(30, (Money.FromDollars(0.1m) + Money.FromDollars(0.2m)).Cents);
    }

    [Theory]
    [InlineData(0.001)]
    [InlineData(1.999)]
    public void FromDollars_rejects_fractions_of_a_cent(decimal dollars)
    {
        Assert.Throws<ArgumentException>(() => Money.FromDollars(dollars));
    }

    [Fact]
    public void Negative_amount_is_rejected()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new Money(-1));
    }

    [Theory]
    [InlineData(100, 3, new long[] { 34, 33, 33 })]
    [InlineData(2, 3, new long[] { 1, 1, 0 })]
    [InlineData(90, 1, new long[] { 90 })]
    public void Split_shares_differ_by_at_most_one_cent_and_add_up(long cents, int parts, long[] expected)
    {
        var shares = new Money(cents).Split(parts);

        Assert.Equal(expected, shares.Select(share => share.Cents));
        Assert.Equal(cents, shares.Sum(share => share.Cents));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-2)]
    public void Split_needs_at_least_one_part(int parts)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new Money(100).Split(parts));
    }

    [Fact]
    public void ToString_uses_US_dollars()
    {
        Assert.Equal("$1,234.50", new Money(123_450).ToString());
    }
}
