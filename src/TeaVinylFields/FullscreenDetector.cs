using System.Runtime.InteropServices;
using System.Text;

namespace TeaVinylFields;

public static class FullscreenDetector
{
    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left, Top, Right, Bottom;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    public static bool IsOtherAppFullscreen(IntPtr ownFormHandle)
    {
        var fg = GetForegroundWindow();
        if (fg == IntPtr.Zero || fg == ownFormHandle) return false;

        var sb = new StringBuilder(128);
        GetClassName(fg, sb, sb.Capacity);
        string cls = sb.ToString();
        if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "SHELLDLL_DefView")
        {
            return false;
        }

        if (!GetWindowRect(fg, out var r)) return false;
        var screen = Screen.FromHandle(fg).Bounds;
        return r.Left <= screen.Left && r.Top <= screen.Top &&
               r.Right >= screen.Right && r.Bottom >= screen.Bottom;
    }
}
