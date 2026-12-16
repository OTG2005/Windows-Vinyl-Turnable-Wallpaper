using System.Diagnostics;
using Microsoft.Win32;

namespace TeaVinylFields;

/// <summary>The tray icon: now playing, music controls, where to show the scene, and a few scene shortcuts.</summary>
public sealed class TrayController : IDisposable
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RunName = "TeaVinylFields";

    private readonly WallpaperForm _form;
    private readonly NotifyIcon _notifyIcon;
    private readonly ContextMenuStrip _menu;
    private readonly Icon _trayIcon;
    private readonly ToolStripMenuItem _nowPlayingItem;
    private readonly ToolStripMenuItem _playPauseItem;
    private readonly ToolStripMenuItem _modeWallpaperItem;
    private readonly ToolStripMenuItem _modeFullscreenItem;
    private readonly ToolStripMenuItem _modeWindowedItem;
    private readonly ToolStripMenuItem _audioReactiveItem;
    private readonly ToolStripMenuItem _desktopClicksItem;
    private readonly ToolStripMenuItem _startupItem;
    private readonly ToolStripMenuItem _filterYtmItem;
    private readonly ToolStripMenuItem _filterAllItem;

    public TrayController(WallpaperForm form)
    {
        _form = form;
        _trayIcon = CreateTrayIcon();
        _menu = new ContextMenuStrip();

        _nowPlayingItem = new ToolStripMenuItem("Tea, Vinyl & Fields") { Enabled = false };
        _playPauseItem = new ToolStripMenuItem("Play / Pause", null, (_, _) => _ = _form.ExecuteMediaControlAsync("playPause"));
        var nextItem = new ToolStripMenuItem("Next song", null, (_, _) => _ = _form.ExecuteMediaControlAsync("next"));
        var prevItem = new ToolStripMenuItem("Previous song", null, (_, _) => _ = _form.ExecuteMediaControlAsync("prev"));

        var displayMenu = new ToolStripMenuItem("Show the terrace");
        _modeWallpaperItem = new ToolStripMenuItem("As the desktop wallpaper", null, (_, _) => _form.ApplyDisplayMode("wallpaper"));
        _modeFullscreenItem = new ToolStripMenuItem("Full screen (Esc to leave)", null, (_, _) => _form.ApplyDisplayMode("fullscreen"));
        _modeWindowedItem = new ToolStripMenuItem("In a window", null, (_, _) => _form.ApplyDisplayMode("windowed"));
        displayMenu.DropDownItems.AddRange(new ToolStripItem[] { _modeWallpaperItem, _modeFullscreenItem, _modeWindowedItem });

        var timeMenu = new ToolStripMenuItem("Time of day");
        string[] times = { "Follow my clock", "Dawn", "Morning", "Noon", "Golden hour", "Sunset", "Dusk", "Night" };
        for (int i = 0; i < times.Length; i++)
        {
            int idx = i;
            timeMenu.DropDownItems.Add(new ToolStripMenuItem(times[i], null, (_, _) => _form.SetSceneSetting("timeMode", idx)));
        }

        var lanternMenu = new ToolStripMenuItem("Lantern");
        foreach (var (key, label) in new[] { ("auto", "After dark"), ("on", "On"), ("off", "Off") })
            lanternMenu.DropDownItems.Add(new ToolStripMenuItem(label, null, (_, _) => _form.SetSceneSetting("lantern", key)));
        var burnerMenu = new ToolStripMenuItem("Gas burner");
        burnerMenu.DropDownItems.Add(new ToolStripMenuItem("Lit", null, (_, _) => _form.SetSceneSetting("flame", true)));
        burnerMenu.DropDownItems.Add(new ToolStripMenuItem("Off", null, (_, _) => _form.SetSceneSetting("flame", false)));

        var settingsItem = new ToolStripMenuItem("Scene settings…", null, (_, _) => _form.OpenSceneSettings());

        _audioReactiveItem = new ToolStripMenuItem("Needle and glow follow the music", null, (_, _) =>
        {
            _form.Settings.AudioReactive = !_form.Settings.AudioReactive;
            _form.Settings.Save();
            SyncChecks();
        });
        _desktopClicksItem = new ToolStripMenuItem("Clicks on the desktop reach the terrace", null, (_, _) =>
        {
            _form.UpdateDesktopClicksEnabled(!_form.Settings.DesktopClicks);
            SyncChecks();
        });
        _startupItem = new ToolStripMenuItem("Start with Windows", null, (_, _) => { SetStartWithWindows(!IsStartWithWindows()); SyncChecks(); });

        var filterMenu = new ToolStripMenuItem("Music source");
        _filterYtmItem = new ToolStripMenuItem("YouTube Music and browsers", null, (_, _) => SetFilter("ytm_and_browsers"));
        _filterAllItem = new ToolStripMenuItem("Any media player", null, (_, _) => SetFilter("all"));
        filterMenu.DropDownItems.AddRange(new ToolStripItem[] { _filterYtmItem, _filterAllItem });

        var openWebItem = new ToolStripMenuItem("Open the scene folder (for Lively)", null, (_, _) =>
        {
            string webDir = WallpaperForm.ResolveWebFolder();
            if (Directory.Exists(webDir)) Process.Start(new ProcessStartInfo("explorer.exe", $"\"{webDir}\"") { UseShellExecute = true });
        });
        var quitItem = new ToolStripMenuItem("Quit", null, (_, _) => _form.RequestQuit());

        _menu.Items.AddRange(new ToolStripItem[]
        {
            _nowPlayingItem, new ToolStripSeparator(),
            _playPauseItem, prevItem, nextItem, new ToolStripSeparator(),
            displayMenu, settingsItem, timeMenu, lanternMenu, burnerMenu, new ToolStripSeparator(),
            _audioReactiveItem, _desktopClicksItem, filterMenu, _startupItem, openWebItem, new ToolStripSeparator(),
            quitItem,
        });

        _notifyIcon = new NotifyIcon
        {
            Icon = _trayIcon,
            Text = "Tea, Vinyl & Fields",
            ContextMenuStrip = _menu,
            Visible = true,
        };
        _notifyIcon.DoubleClick += (_, _) =>
            _form.ApplyDisplayMode(_form.ActiveDisplayMode == "fullscreen" ? _form.Settings.DisplayMode : "fullscreen");

        _form.StateSynced += SyncChecks;
        SyncChecks();
    }

    private void SetFilter(string mode)
    {
        _form.Settings.FilterMode = mode;
        _form.Settings.Save();
        _form.MediaService.FilterMode = mode;
        SyncChecks();
    }

    private static bool IsStartWithWindows()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey);
        return key?.GetValue(RunName) != null;
    }

    private static void SetStartWithWindows(bool on)
    {
        using var key = Registry.CurrentUser.CreateSubKey(RunKey);
        if (on) key.SetValue(RunName, $"\"{Environment.ProcessPath}\" --wallpaper");
        else key.DeleteValue(RunName, false);
    }

    private void SyncChecks()
    {
        if (_form.InvokeRequired)
        {
            _form.BeginInvoke(SyncChecks);
            return;
        }
        var media = _form.MediaService.Current;
        string header = media.HasSession ? $"{(media.IsPlaying ? "▶" : "⏸")} {media.Title} — {media.Artist}" : "Tea, Vinyl & Fields — nothing playing";
        _nowPlayingItem.Text = header.Length > 58 ? header[..55] + "..." : header;
        _playPauseItem.Text = media.IsPlaying ? "Pause" : "Play";
        _notifyIcon.Text = (media.HasSession ? $"{media.Title} — {media.Artist}" : "Tea, Vinyl & Fields") is var tip && tip.Length > 63 ? tip[..60] + "..." : tip;

        _modeWallpaperItem.Checked = _form.ActiveDisplayMode == "wallpaper";
        _modeFullscreenItem.Checked = _form.ActiveDisplayMode == "fullscreen";
        _modeWindowedItem.Checked = _form.ActiveDisplayMode == "windowed";
        _audioReactiveItem.Checked = _form.Settings.AudioReactive;
        _desktopClicksItem.Checked = _form.Settings.DesktopClicks;
        _startupItem.Checked = IsStartWithWindows();
        _filterYtmItem.Checked = _form.Settings.FilterMode != "all";
        _filterAllItem.Checked = _form.Settings.FilterMode == "all";
    }

    /// <summary>A little glass of tea with mint, drawn for the tray.</summary>
    private static Icon CreateTrayIcon()
    {
        using var bmp = new Bitmap(32, 32);
        using var g = Graphics.FromImage(bmp);
        g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
        g.Clear(Color.Transparent);
        using var disc = new SolidBrush(Color.FromArgb(28, 24, 22));
        using var rim = new Pen(Color.FromArgb(220, 170, 90), 2f);
        using var label = new SolidBrush(Color.FromArgb(196, 92, 46));
        using var leaf = new SolidBrush(Color.FromArgb(92, 160, 70));
        g.FillEllipse(disc, 2, 2, 28, 28);
        g.DrawEllipse(rim, 2, 2, 28, 28);
        g.FillEllipse(label, 10, 10, 12, 12);
        g.FillEllipse(leaf, 17, 4, 9, 6);
        return Icon.FromHandle(bmp.GetHicon());
    }

    public void Dispose()
    {
        _notifyIcon.Visible = false;
        _notifyIcon.Dispose();
        _menu.Dispose();
        _trayIcon.Dispose();
    }
}
