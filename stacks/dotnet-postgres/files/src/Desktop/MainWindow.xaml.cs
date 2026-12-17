using System.Windows;
using {{SLUG_PASCAL}}.Core;

namespace {{SLUG_PASCAL}}.Desktop;

/// <summary>
/// Window code only shows data. Decisions live in Core, where they are tested without a window.
/// </summary>
public sealed partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
        Status.Text = $"Core is linked: {new Money(123_450)}";
    }
}
