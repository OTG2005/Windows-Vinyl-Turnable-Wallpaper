using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TeaVinylFields;

/// <summary>
/// Hosts the scene in WebView2. Three ways to show it: behind the desktop icons
/// (wallpaper), over everything (full screen), or in a normal window.
/// The app reads and controls the music itself (Windows media sessions),
/// measures the sound for the VU needle, and forwards desktop clicks.
/// </summary>
public sealed class WallpaperForm : Form
{
    private readonly AppSettings _settings;
    private readonly MediaSessionService _mediaService;
    private readonly AudioMeterService _audioService;
    private readonly DesktopWallpaperHost _desktopHost = new();
    private readonly DesktopMouseForwarder _mouseForwarder;
    private readonly LocalBridgeServer _bridgeServer;
    private readonly WebView2 _webView = new();
    private readonly System.Windows.Forms.Timer _audioTimer = new() { Interval = 33 };
    private readonly System.Windows.Forms.Timer _pollTimer = new() { Interval = 1000 };

    private bool _webViewReady;
    private bool _isAttachedToDesktop;
    private bool _wantedWallpaperMode;
    private bool _pausedByFullscreen;
    private bool _allowClose;
    private string _activeDisplayMode;

    public event Action? StateSynced;

    public AppSettings Settings => _settings;
    public MediaSessionService MediaService => _mediaService;
    public string ActiveDisplayMode => _activeDisplayMode;
    public string DesktopAttachStatus => _desktopHost.LastAttachMode;

    public WallpaperForm(AppSettings settings, string? initialModeOverride = null)
    {
        _settings = settings;
        _activeDisplayMode = initialModeOverride ?? settings.DisplayMode;
        _mediaService = new MediaSessionService { FilterMode = settings.FilterMode };
        _audioService = new AudioMeterService();
        _mouseForwarder = new DesktopMouseForwarder(this);
        _bridgeServer = new LocalBridgeServer(GetState, HandleBridgeControlAsync);

        Text = "Tea, Vinyl & Fields";
        BackColor = Color.FromArgb(26, 18, 12);
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = _activeDisplayMode != "wallpaper";
        StartPosition = FormStartPosition.Manual;
        KeyPreview = true;
        Bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);

        _webView.Dock = DockStyle.Fill;
        _webView.DefaultBackgroundColor = Color.FromArgb(26, 18, 12);
        Controls.Add(_webView);

        _mediaService.MediaChanged += OnMediaChanged;
        _mouseForwarder.PointerMoved += (nx, ny) => ForwardPointer("onDesktopPointerMove", nx, ny);
        _mouseForwarder.DesktopClicked += (nx, ny) => ForwardPointer("onDesktopClick", nx, ny);
        _audioTimer.Tick += OnAudioTick;
        _pollTimer.Tick += OnPollTick;
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        ApplyDisplayMode(_activeDisplayMode, persist: false);
        _bridgeServer.Start();
        await _mediaService.InitializeAsync();
        await InitializeWebViewAsync();
        PushSettingsToWeb();
        _audioTimer.Start();
        _pollTimer.Start();
        Log($"Started mode={_activeDisplayMode} attach={_desktopHost.LastAttachMode} webview={_webViewReady} bridge={_bridgeServer.IsListening}");
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string userData = Path.Combine(AppSettings.DataFolder, "WebView2");
            Directory.CreateDirectory(userData);
            // keep drawing normally while sitting behind the desktop icons
            string extra = "--autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling";
            var debugPort = Environment.GetEnvironmentVariable("TVF_DEBUG_PORT");
            if (!string.IsNullOrEmpty(debugPort)) extra += $" --remote-debugging-port={debugPort}";
            var env = await CoreWebView2Environment.CreateAsync(null, userData, new CoreWebView2EnvironmentOptions(extra));
            await _webView.EnsureCoreWebView2Async(env);

            var core = _webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.SetVirtualHostNameToFolderMapping("tea.wallpaper.local", ResolveWebFolder(), CoreWebView2HostResourceAccessKind.Allow);
            core.WebMessageReceived += OnWebMessageReceived;
            core.Navigate("https://tea.wallpaper.local/index.html");
            _webViewReady = true;
        }
        catch (Exception ex)
        {
            _webViewReady = false;
            Log($"WebView2 init error: {ex.Message}");
        }
    }

    public static string ResolveWebFolder()
    {
        string local = Path.Combine(AppContext.BaseDirectory, "web");
        if (File.Exists(Path.Combine(local, "index.html"))) return local;
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (int i = 0; i < 6 && dir != null; i++)
        {
            string candidate = Path.Combine(dir.FullName, "web");
            if (File.Exists(Path.Combine(candidate, "index.html"))) return candidate;
            dir = dir.Parent;
        }
        return local;
    }

    private static Rectangle WindowedBounds(Rectangle screen) =>
        new(screen.Left + Math.Max(0, (screen.Width - 1280) / 2), screen.Top + Math.Max(0, (screen.Height - 720) / 2), 1280, 720);

    public void ApplyDisplayMode(string mode, bool persist = true)
    {
        _activeDisplayMode = mode;
        _wantedWallpaperMode = mode == "wallpaper";
        if (persist && mode != "fullscreen")
        {
            // Full screen is a moment, not a home: the app always comes back as the wallpaper or a window.
            _settings.DisplayMode = mode;
            _settings.Save();
        }

        var bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
        if (mode == "wallpaper")
        {
            TopMost = false;
            ShowInTaskbar = false;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;
            Bounds = bounds;
            _isAttachedToDesktop = _desktopHost.AttachToDesktop(this);
            if (_isAttachedToDesktop)
            {
                _webView.PerformLayout();
                _webView.Invalidate();
                if (_settings.DesktopClicks) _mouseForwarder.Start(); else _mouseForwarder.Stop();
            }
            else
            {
                // Explorer may be restarting: show a window for now; the poll timer retries.
                _mouseForwarder.Stop();
                FormBorderStyle = FormBorderStyle.Sizable;
                ShowInTaskbar = true;
                Bounds = WindowedBounds(bounds);
                Show();
            }
        }
        else
        {
            _mouseForwarder.Stop();
            if (_isAttachedToDesktop)
            {
                _desktopHost.DetachFromDesktop(this);
                _isAttachedToDesktop = false;
            }
            ShowInTaskbar = true;
            WindowState = FormWindowState.Normal;
            if (mode == "fullscreen")
            {
                FormBorderStyle = FormBorderStyle.None;
                TopMost = true;
                Bounds = bounds;
            }
            else
            {
                TopMost = false;
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = WindowedBounds(bounds);
            }
            Show();
            Activate();
            _webView.Focus();
        }

        PushSettingsToWeb();
        StateSynced?.Invoke();
    }

    public void PushSettingsToWeb() =>
        PostToWeb(new { type = "settings", data = new { hostMode = _activeDisplayMode, paused = _pausedByFullscreen, desktopClicks = _settings.DesktopClicks } });

    /// <summary>Change one of the scene's own settings (time of day, lantern, burner...).</summary>
    public void SetSceneSetting(string key, object value) => PostToWeb(new { type = "setSetting", key, value });

    public void OpenSceneSettings()
    {
        // Behind the icons the menu is hard to reach, so bring the terrace to the front first (Esc goes back).
        if (_activeDisplayMode == "wallpaper") ApplyDisplayMode("fullscreen");
        PostToWeb(new { type = "openSettings" });
    }

    private void OnMediaChanged(MediaSnapshot snap)
    {
        if (IsDisposed) return;
        BeginInvoke(() =>
        {
            PostToWeb(new { type = "media", data = ToMediaDto(snap) });
            StateSynced?.Invoke();
        });
    }

    private void OnAudioTick(object? sender, EventArgs e)
    {
        if (!_webViewReady || _pausedByFullscreen || !_settings.AudioReactive) return;
        var (peak, energy, beat) = _audioService.Sample();
        PostToWeb(new { type = "audio", data = new { peak, energy, beat } });
    }

    private async void OnPollTick(object? sender, EventArgs e)
    {
        await _mediaService.RefreshAsync();

        if (_wantedWallpaperMode && _activeDisplayMode == "wallpaper" && (!_isAttachedToDesktop || !_desktopHost.IsParentAlive))
        {
            if (_desktopHost.AttachToDesktop(this))
            {
                _isAttachedToDesktop = true;
                TopMost = false;
                ShowInTaskbar = false;
                FormBorderStyle = FormBorderStyle.None;
                Bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
                _webView.PerformLayout();
                _webView.Invalidate();
                if (_settings.DesktopClicks) _mouseForwarder.Start();
            }
        }

        // Save the GPU while a game or video covers the desktop.
        bool shouldPause = _activeDisplayMode == "wallpaper" && _isAttachedToDesktop && FullscreenDetector.IsOtherAppFullscreen(Handle);
        if (shouldPause != _pausedByFullscreen)
        {
            _pausedByFullscreen = shouldPause;
            PushSettingsToWeb();
        }
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            string type = root.TryGetProperty("type", out var tEl) ? tEl.GetString() ?? "" : "";
            switch (type)
            {
                case "webReady":
                    PushSettingsToWeb();
                    PostToWeb(new { type = "media", data = ToMediaDto(_mediaService.Current) });
                    break;
                case "mediaControl":
                    string? action = root.TryGetProperty("action", out var aEl) ? aEl.GetString() : null;
                    double? sec = root.TryGetProperty("sec", out var sEl) && sEl.ValueKind == JsonValueKind.Number ? sEl.GetDouble() : null;
                    _ = ExecuteMediaControlAsync(action, sec);
                    break;
                case "toggleFullscreen":
                    ApplyDisplayMode(_activeDisplayMode == "fullscreen" ? _settings.DisplayMode : "fullscreen");
                    break;
                case "exitFullscreen":
                    if (_activeDisplayMode == "fullscreen") ApplyDisplayMode(_settings.DisplayMode == "fullscreen" ? "wallpaper" : _settings.DisplayMode);
                    break;
            }
        }
        catch
        {
            // Ignore a malformed message
        }
    }

    private Task HandleBridgeControlAsync(string type, string? action)
    {
        if (type == "mediaControl") return ExecuteMediaControlAsync(action, null);
        if (type == "displayMode" && action is "wallpaper" or "fullscreen" or "windowed")
        {
            BeginInvoke(() => ApplyDisplayMode(action!));
        }
        return Task.CompletedTask;
    }

    public async Task ExecuteMediaControlAsync(string? action, double? sec = null)
    {
        switch (action)
        {
            case "playPause": await _mediaService.TogglePlayPauseAsync(); break;
            case "next": await _mediaService.NextTrackAsync(); break;
            case "prev": await _mediaService.PreviousTrackAsync(); break;
            case "seek": if (sec.HasValue) await _mediaService.SeekAsync(sec.Value); break;
        }
    }

    public void UpdateDesktopClicksEnabled(bool enabled)
    {
        _settings.DesktopClicks = enabled;
        _settings.Save();
        if (_activeDisplayMode == "wallpaper" && enabled) _mouseForwarder.Start(); else _mouseForwarder.Stop();
        PushSettingsToWeb();
        StateSynced?.Invoke();
    }

    private void ForwardPointer(string fn, double nx, double ny)
    {
        if (!_webViewReady || _activeDisplayMode != "wallpaper" || _webView.CoreWebView2 == null) return;
        _ = _webView.CoreWebView2.ExecuteScriptAsync(
            FormattableString.Invariant($"window.{fn} && window.{fn}({nx:F4}, {ny:F4});"));
    }

    private void PostToWeb(object obj)
    {
        if (!_webViewReady || _webView.CoreWebView2 == null || IsDisposed) return;
        try { _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(obj)); }
        catch { /* disposal race */ }
    }

    private object GetState() => new
    {
        ok = true,
        service = "TeaVinylFields",
        displayMode = _activeDisplayMode,
        desktopAttachMode = _desktopHost.LastAttachMode,
        webViewReady = _webViewReady,
        audioMeterAvailable = _audioService.IsAvailable,
        media = ToMediaDto(_mediaService.Current),
    };

    private static object ToMediaDto(MediaSnapshot s) => new
    {
        hasSession = s.HasSession,
        title = s.Title,
        artist = s.Artist,
        album = s.Album,
        thumbnailUrl = s.ThumbnailUrl,
        isPlaying = s.IsPlaying,
        positionSec = s.PositionSec,
        durationSec = s.DurationSec,
        sourceApp = s.SourceApp,
    };

    private static void Log(string line)
    {
        try { File.AppendAllText(Path.Combine(AppSettings.DataFolder, "app.log"), $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {line}{Environment.NewLine}"); }
        catch { /* not fatal */ }
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        if (e.KeyCode == Keys.Escape && _activeDisplayMode == "fullscreen") ApplyDisplayMode(_settings.DisplayMode == "fullscreen" ? "wallpaper" : _settings.DisplayMode);
        else if (e.KeyCode == Keys.F11) ApplyDisplayMode(_activeDisplayMode == "fullscreen" ? _settings.DisplayMode : "fullscreen");
        base.OnKeyDown(e);
    }

    public void RequestQuit()
    {
        _allowClose = true;
        Close();
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!_allowClose && e.CloseReason == CloseReason.UserClosing && _activeDisplayMode != "windowed")
        {
            e.Cancel = true;
            ApplyDisplayMode("wallpaper");
            return;
        }
        _audioTimer.Stop();
        _pollTimer.Stop();
        _mouseForwarder.Dispose();
        if (_isAttachedToDesktop)
        {
            _desktopHost.DetachFromDesktop(this);
            _isAttachedToDesktop = false;
        }
        _bridgeServer.Dispose();
        _mediaService.Dispose();
        _audioService.Dispose();
        base.OnFormClosing(e);
    }
}
