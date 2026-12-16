using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace TeaVinylFields;

public sealed class DesktopMouseForwarder : IDisposable
{
    private const int WH_MOUSE_LL = 14;
    private const int WM_MOUSEMOVE = 0x0200;
    private const int WM_LBUTTONDOWN = 0x0201;

    private delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int x;
        public int y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSLLHOOKSTRUCT
    {
        public POINT pt;
        public uint mouseData;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT point);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    private readonly Control _uiDispatcher;
    private readonly LowLevelMouseProc _proc;
    private IntPtr _hookId = IntPtr.Zero;
    private long _lastMoveTicks;

    public event Action<double, double>? PointerMoved;
    public event Action<double, double>? DesktopClicked;

    public DesktopMouseForwarder(Control uiDispatcher)
    {
        _uiDispatcher = uiDispatcher;
        _proc = HookCallback;
    }

    public bool IsEnabled { get; private set; }

    public void Start()
    {
        if (_hookId != IntPtr.Zero) return;
        using var curProcess = Process.GetCurrentProcess();
        using var curModule = curProcess.MainModule;
        _hookId = SetWindowsHookEx(
            WH_MOUSE_LL,
            _proc,
            GetModuleHandle(curModule?.ModuleName),
            0);
        IsEnabled = _hookId != IntPtr.Zero;
    }

    public void Stop()
    {
        if (_hookId == IntPtr.Zero) return;
        UnhookWindowsHookEx(_hookId);
        _hookId = IntPtr.Zero;
        IsEnabled = false;
    }

    private IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            int msg = wParam.ToInt32();
            if (msg == WM_MOUSEMOVE || msg == WM_LBUTTONDOWN)
            {
                var hookStruct = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
                long nowTicks = Environment.TickCount64;
                if (msg == WM_LBUTTONDOWN || nowTicks - _lastMoveTicks >= 33)
                {
                    if (msg == WM_MOUSEMOVE) _lastMoveTicks = nowTicks;
                    var pt = hookStruct.pt;
                    bool isClick = msg == WM_LBUTTONDOWN;
                    if (_uiDispatcher.IsHandleCreated && !_uiDispatcher.IsDisposed)
                    {
                        try
                        {
                            _uiDispatcher.BeginInvoke(() => ProcessDesktopPointer(pt, isClick));
                        }
                        catch
                        {
                            // Ignore shutdown race
                        }
                    }
                }
            }
        }
        return CallNextHookEx(_hookId, nCode, wParam, lParam);
    }

    private void ProcessDesktopPointer(POINT pt, bool isClick)
    {
        var underCursor = WindowFromPoint(pt);
        if (underCursor == IntPtr.Zero) return;

        var sb = new StringBuilder(128);
        GetClassName(underCursor, sb, sb.Capacity);
        string cls = sb.ToString();

        bool isDesktopSurface =
            cls == "SysListView32" ||
            cls == "SHELLDLL_DefView" ||
            cls == "Progman" ||
            cls == "WorkerW";

        if (!isDesktopSurface) return;

        var bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
        if (!bounds.Contains(pt.x, pt.y)) return;

        double nx = (pt.x - bounds.Left) / (double)Math.Max(1, bounds.Width);
        double ny = (pt.y - bounds.Top) / (double)Math.Max(1, bounds.Height);

        if (isClick)
        {
            DesktopClicked?.Invoke(nx, ny);
        }
        else
        {
            PointerMoved?.Invoke(nx, ny);
        }
    }

    public void Dispose()
    {
        Stop();
    }
}
