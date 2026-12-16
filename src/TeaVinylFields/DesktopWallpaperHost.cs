using System.Runtime.InteropServices;

namespace TeaVinylFields;

public sealed class DesktopWallpaperHost
{
    private const int GWL_STYLE = -16;
    private const int GWL_EXSTYLE = -20;

    private const uint WS_CHILD = 0x40000000;
    private const uint WS_VISIBLE = 0x10000000;
    private const uint WS_CLIPSIBLINGS = 0x04000000;
    private const uint WS_CLIPCHILDREN = 0x02000000;
    private const uint WS_POPUP = 0x80000000;

    private const uint WS_EX_TOOLWINDOW = 0x00000080;
    private const uint WS_EX_LAYERED = 0x00080000;
    private const uint WS_EX_NOACTIVATE = 0x08000000;
    private const uint WS_EX_NOREDIRECTIONBITMAP = 0x00200000;

    private const uint LWA_ALPHA = 0x00000002;
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOMOVE = 0x0002;
    private const uint SWP_NOZORDER = 0x0004;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const uint SWP_FRAMECHANGED = 0x0020;
    private const uint SWP_SHOWWINDOW = 0x0040;
    private const uint SPI_SETDESKWALLPAPER = 0x0014;
    private const uint SMTO_NORMAL = 0x0000;

    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr FindWindow(string lpClassName, string? lpWindowName);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string? lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam,
        uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(
        IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW", SetLastError = true)]
    private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW", SetLastError = true)]
    private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);

    [DllImport("user32.dll")]
    private static extern bool ScreenToClient(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern bool InvalidateRect(IntPtr hWnd, IntPtr lpRect, bool bErase);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, string? pvParam, uint fWinIni);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    public string LastAttachMode { get; private set; } = "unattached";
    public IntPtr AttachedParentHandle { get; private set; }
    public bool IsParentAlive => AttachedParentHandle != IntPtr.Zero && IsWindow(AttachedParentHandle);

    public bool AttachToDesktop(Form form)
    {
        if (!form.IsHandleCreated) form.CreateControl();
        var hwnd = form.Handle;

        var progman = FindWindow("Progman", null);
        if (progman == IntPtr.Zero)
        {
            LastAttachMode = "failed:progman_not_found";
            return false;
        }

        // Trigger Progman to spawn / update the desktop WorkerW layer
        SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), SMTO_NORMAL, 1000, out _);
        SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, SMTO_NORMAL, 1000, out _);

        long progmanExStyle = GetWindowLongPtr64(progman, GWL_EXSTYLE).ToInt64();
        bool isRaisedDesktop24H2 = (progmanExStyle & WS_EX_NOREDIRECTIONBITMAP) != 0;

        var bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);

        if (isRaisedDesktop24H2)
        {
            // Windows 11 24H2+ (Build 26100+): SHELLDLL_DefView is a layered child of Progman
            var shellDefView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);

            long exStyle = GetWindowLongPtr64(hwnd, GWL_EXSTYLE).ToInt64();
            exStyle |= WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            SetWindowLongPtr64(hwnd, GWL_EXSTYLE, new IntPtr(exStyle));
            SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);

            long style = GetWindowLongPtr64(hwnd, GWL_STYLE).ToInt64();
            style &= ~unchecked((long)WS_POPUP);
            style |= WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS | WS_CLIPCHILDREN;
            SetWindowLongPtr64(hwnd, GWL_STYLE, new IntPtr(style));

            SetParent(hwnd, progman);

            // Re-apply layered opacity after SetParent
            SetWindowLongPtr64(hwnd, GWL_EXSTYLE, new IntPtr(exStyle));
            SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);

            var pt = new POINT { X = bounds.Left, Y = bounds.Top };
            ScreenToClient(progman, ref pt);

            var insertAfter = shellDefView != IntPtr.Zero ? shellDefView : IntPtr.Zero;
            SetWindowPos(
                hwnd,
                insertAfter,
                pt.X,
                pt.Y,
                bounds.Width,
                bounds.Height,
                SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);

            AttachedParentHandle = progman;
            LastAttachMode = "win11_24h2_progman_layered";
            return true;
        }

        // Legacy Windows 10 / Windows 11 pre-24H2 WorkerW path
        IntPtr workerW = IntPtr.Zero;
        EnumWindows((topHwnd, _) =>
        {
            var defView = FindWindowEx(topHwnd, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (defView != IntPtr.Zero)
            {
                workerW = FindWindowEx(IntPtr.Zero, topHwnd, "WorkerW", null);
            }
            return true;
        }, IntPtr.Zero);

        if (workerW == IntPtr.Zero)
        {
            workerW = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
        }

        if (workerW == IntPtr.Zero)
        {
            LastAttachMode = "failed:workerw_not_found";
            return false;
        }

        long legacyStyle = GetWindowLongPtr64(hwnd, GWL_STYLE).ToInt64();
        legacyStyle &= ~unchecked((long)WS_POPUP);
        legacyStyle |= WS_CHILD | WS_VISIBLE;
        SetWindowLongPtr64(hwnd, GWL_STYLE, new IntPtr(legacyStyle));

        SetParent(hwnd, workerW);
        var legacyPt = new POINT { X = bounds.Left, Y = bounds.Top };
        ScreenToClient(workerW, ref legacyPt);
        SetWindowPos(
            hwnd,
            IntPtr.Zero,
            legacyPt.X,
            legacyPt.Y,
            bounds.Width,
            bounds.Height,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);

        AttachedParentHandle = workerW;
        LastAttachMode = "legacy_workerw";
        return true;
    }

    public void DetachFromDesktop(Form form)
    {
        if (!form.IsHandleCreated) return;
        var hwnd = form.Handle;

        SetParent(hwnd, IntPtr.Zero);

        long style = GetWindowLongPtr64(hwnd, GWL_STYLE).ToInt64();
        style &= ~unchecked((long)WS_CHILD);
        SetWindowLongPtr64(hwnd, GWL_STYLE, new IntPtr(style));

        long exStyle = GetWindowLongPtr64(hwnd, GWL_EXSTYLE).ToInt64();
        exStyle &= ~unchecked((long)(WS_EX_LAYERED | WS_EX_NOACTIVATE));
        SetWindowLongPtr64(hwnd, GWL_EXSTYLE, new IntPtr(exStyle));

        SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);

        AttachedParentHandle = IntPtr.Zero;
        LastAttachMode = "detached";

        var progman = FindWindow("Progman", null);
        if (progman != IntPtr.Zero)
        {
            InvalidateRect(progman, IntPtr.Zero, true);
        }
        SystemParametersInfo(SPI_SETDESKWALLPAPER, 0, null, 0);
    }
}
