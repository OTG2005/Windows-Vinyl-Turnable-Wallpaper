using System.Drawing.Imaging;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text.Json;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace TeaVinylFields;

public sealed record MediaSnapshot(
    bool HasSession,
    string Title,
    string Artist,
    string Album,
    string ThumbnailUrl,
    bool IsPlaying,
    double PositionSec,
    double DurationSec,
    string SourceApp);

public sealed class MediaSessionService : IDisposable
{
    private static readonly string[] BrowserTokens =
    {
        "chrome", "msedge", "edge", "brave", "firefox", "opera", "vivaldi", "arc", "zen"
    };

    private static readonly string[] YtmTokens =
    {
        "youtube", "ytmusic", "th-ch"
    };

    private readonly HttpClient _http = new() { Timeout = TimeSpan.FromMilliseconds(220) };
    private readonly HttpClient _coverHttp = new() { Timeout = TimeSpan.FromSeconds(3.5) };
    private readonly SemaphoreSlim _refreshLock = new(1, 1);

    private GlobalSystemMediaTransportControlsSessionManager? _manager;
    private GlobalSystemMediaTransportControlsSession? _activeSession;
    private string _filterMode = "ytm_and_browsers";

    private string _lastTrackKey = "";
    private string _cachedThumbDataUrl = "";
    private bool _hasRealGsmtcThumb;
    private ulong _lastThumbRawSize;
    private bool _thumbDirty;
    private long _trackChangedTick;
    private string _onlineArtAttemptedKey = "";

    private long _lastLocalApiProbeMs;
    private bool _localApiAvailable;
    private bool _disposed;

    public MediaSnapshot Current { get; private set; } = new(
        false, "Nile Breeze Sessions", "Waiting for YouTube Music...",
        "Egyptian Countryside", "", false, 0, 210, "");

    public event Action<MediaSnapshot>? MediaChanged;

    public string FilterMode
    {
        get => _filterMode;
        set
        {
            if (_filterMode != value)
            {
                _filterMode = value;
                _ = RefreshAsync();
            }
        }
    }

    public async Task InitializeAsync()
    {
        try
        {
            _manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            _manager.SessionsChanged += (_, _) => _ = RefreshAsync();
            _manager.CurrentSessionChanged += (_, _) => _ = RefreshAsync();
            await RefreshAsync();
        }
        catch
        {
            // Keep default idle state if WinRT GSMTC is unavailable
        }
    }

    public async Task RefreshAsync()
    {
        if (_disposed) return;
        if (!await _refreshLock.WaitAsync(0)) return;

        try
        {
            var next = await ReadBestMediaAsync();
            bool changed = next != Current;
            Current = next;
            if (changed)
            {
                MediaChanged?.Invoke(next);
            }
        }
        catch
        {
            // Ignore transient WinRT COM exceptions during session teardown
        }
        finally
        {
            _refreshLock.Release();
        }
    }

    private async Task<MediaSnapshot> ReadBestMediaAsync()
    {
        // 1. Optional fast check of th-ch/youtube-music local API if known active or probed every 5s
        long nowMs = Environment.TickCount64;
        if (_localApiAvailable || nowMs - _lastLocalApiProbeMs > 5000)
        {
            _lastLocalApiProbeMs = nowMs;
            var localSnap = await TryReadThChLocalApiAsync();
            if (localSnap != null)
            {
                _localApiAvailable = true;
                return localSnap;
            }
            _localApiAvailable = false;
        }

        // 2. Windows Global System Media Transport Controls (Chrome, Edge, Brave, Firefox, YTM PWA/Desktop)
        if (_manager == null)
        {
            return IdleSnapshot();
        }

        var sessions = _manager.GetSessions();
        if (sessions == null || sessions.Count == 0)
        {
            AttachSession(null);
            return IdleSnapshot();
        }

        GlobalSystemMediaTransportControlsSession? best = null;
        int bestScore = int.MinValue;

        foreach (var s in sessions)
        {
            int score = ScoreSession(s);
            if (score > bestScore)
            {
                bestScore = score;
                best = s;
            }
        }

        if (best == null || bestScore < 0)
        {
            AttachSession(null);
            return IdleSnapshot();
        }

        AttachSession(best);

        var props = await best.TryGetMediaPropertiesAsync();
        var pb = best.GetPlaybackInfo();
        var tl = best.GetTimelineProperties();

        string title = props?.Title?.Trim() ?? "";
        string artist = props?.Artist?.Trim() ?? "";
        string album = props?.AlbumTitle?.Trim() ?? "";
        bool isPlaying = pb?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;

        if (string.IsNullOrEmpty(title) && string.IsNullOrEmpty(artist))
        {
            return IdleSnapshot();
        }

        double durationSec = Math.Max(1, (tl.EndTime - tl.StartTime).TotalSeconds);
        double posSec = Math.Clamp((tl.Position - tl.StartTime).TotalSeconds, 0, durationSec);
        if (isPlaying && tl.LastUpdatedTime != DateTimeOffset.MinValue)
        {
            var elapsed = (DateTimeOffset.UtcNow - tl.LastUpdatedTime).TotalSeconds;
            if (elapsed > 0 && elapsed < 30)
            {
                posSec = Math.Clamp(posSec + elapsed, 0, durationSec);
            }
        }

        string trackKey = $"{best.SourceAppUserModelId}|{title}|{artist}";
        if (trackKey != _lastTrackKey)
        {
            _lastTrackKey = trackKey;
            _cachedThumbDataUrl = "";
            _hasRealGsmtcThumb = false;
            _lastThumbRawSize = 0;
            _thumbDirty = true;
            _trackChangedTick = Environment.TickCount64;
            SchedulePostSkipRefreshes();
        }

        if (!_hasRealGsmtcThumb || _thumbDirty)
        {
            _thumbDirty = false;
            var (dataUrl, isValidCover, rawSize) = await TryReadRealGsmtcCoverAsync(
                props?.Thumbnail,
                _lastThumbRawSize,
                _hasRealGsmtcThumb);

            if (isValidCover && !string.IsNullOrEmpty(dataUrl))
            {
                _cachedThumbDataUrl = dataUrl;
                _hasRealGsmtcThumb = true;
                _lastThumbRawSize = rawSize;
            }
            else if (rawSize > 0)
            {
                _lastThumbRawSize = rawSize;
            }
        }

        // If Chrome hasn't delivered a non-icon cover within 1.4s after track change, fetch clean album cover online
        if (!_hasRealGsmtcThumb &&
            Environment.TickCount64 - _trackChangedTick >= 1400 &&
            _onlineArtAttemptedKey != trackKey)
        {
            _onlineArtAttemptedKey = trackKey;
            _ = TryFetchOnlineCoverAsync(trackKey, title, artist);
        }

        return new MediaSnapshot(
            HasSession: true,
            Title: string.IsNullOrEmpty(title) ? "Unknown Track" : title,
            Artist: string.IsNullOrEmpty(artist) ? "YouTube Music" : artist,
            Album: album,
            ThumbnailUrl: _cachedThumbDataUrl,
            IsPlaying: isPlaying,
            PositionSec: posSec,
            DurationSec: durationSec,
            SourceApp: best.SourceAppUserModelId ?? "");
    }

    private void SchedulePostSkipRefreshes()
    {
        _ = Task.Run(async () =>
        {
            foreach (int delayMs in new[] { 400, 700, 1100, 1400 })
            {
                await Task.Delay(delayMs);
                if (_disposed || _hasRealGsmtcThumb) break;
                _thumbDirty = true;
                await RefreshAsync();
            }
        });
    }

    private async Task TryFetchOnlineCoverAsync(string trackKey, string title, string artist)
    {
        if (string.IsNullOrWhiteSpace(title)) return;
        try
        {
            string query = string.IsNullOrWhiteSpace(artist) ? title : $"{artist} {title}";
            string? coverUrl = await QueryDeezerCoverAsync(query) ?? await QueryItunesCoverAsync(query);
            if (string.IsNullOrEmpty(coverUrl)) return;

            byte[] imgBytes = await _coverHttp.GetByteArrayAsync(coverUrl);
            if (imgBytes.Length < 500) return;

            using var msIn = new MemoryStream(imgBytes);
            using var rawBmp = new Bitmap(msIn);
            using var cropped = CropBlackBorders(rawBmp);
            using var msOut = new MemoryStream();
            cropped.Save(msOut, ImageFormat.Png);
            string dataUrl = "data:image/png;base64," + Convert.ToBase64String(msOut.ToArray());

            if (!_disposed && _lastTrackKey == trackKey && !_hasRealGsmtcThumb)
            {
                _cachedThumbDataUrl = dataUrl;
                Current = Current with { ThumbnailUrl = dataUrl };
                MediaChanged?.Invoke(Current);
            }
        }
        catch
        {
            // Ignore offline / lookup failures silently
        }
    }

    private async Task<string?> QueryDeezerCoverAsync(string query)
    {
        try
        {
            string url = $"https://api.deezer.com/search?q={Uri.EscapeDataString(query)}&limit=3";
            using var resp = await _coverHttp.GetAsync(url);
            if (!resp.IsSuccessStatusCode) return null;
            var json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("data", out var data) || data.GetArrayLength() == 0)
            {
                return null;
            }
            var first = data[0];
            if (first.TryGetProperty("album", out var album))
            {
                if (album.TryGetProperty("cover_big", out var big) && !string.IsNullOrEmpty(big.GetString()))
                    return big.GetString();
                if (album.TryGetProperty("cover_xl", out var xl) && !string.IsNullOrEmpty(xl.GetString()))
                    return xl.GetString();
            }
        }
        catch { }
        return null;
    }

    private async Task<string?> QueryItunesCoverAsync(string query)
    {
        try
        {
            string url = $"https://itunes.apple.com/search?term={Uri.EscapeDataString(query)}&media=music&entity=song&limit=3";
            using var resp = await _coverHttp.GetAsync(url);
            if (!resp.IsSuccessStatusCode) return null;
            var json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("results", out var results) || results.GetArrayLength() == 0)
            {
                return null;
            }
            var first = results[0];
            if (first.TryGetProperty("artworkUrl100", out var art) && !string.IsNullOrEmpty(art.GetString()))
            {
                return art.GetString()!.Replace("100x100bb", "600x600bb");
            }
        }
        catch { }
        return null;
    }

    private int ScoreSession(GlobalSystemMediaTransportControlsSession s)
    {
        string app = (s.SourceAppUserModelId ?? "").ToLowerInvariant();
        bool isYtm = YtmTokens.Any(tok => app.Contains(tok));
        bool isBrowser = BrowserTokens.Any(tok => app.Contains(tok));

        if (_filterMode != "all" && !isYtm && !isBrowser)
        {
            return -1;
        }

        var pb = s.GetPlaybackInfo();
        bool playing = pb?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
        bool paused = pb?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Paused;

        int score = 0;
        if (isYtm) score += 200;
        else if (isBrowser) score += 100;
        else score += 30;

        if (playing) score += 80;
        else if (paused) score += 20;

        return score;
    }

    private void AttachSession(GlobalSystemMediaTransportControlsSession? session)
    {
        if (ReferenceEquals(_activeSession, session)) return;
        if (_activeSession != null)
        {
            _activeSession.MediaPropertiesChanged -= OnSessionChanged;
            _activeSession.PlaybackInfoChanged -= OnSessionChanged;
        }
        _activeSession = session;
        if (_activeSession != null)
        {
            _activeSession.MediaPropertiesChanged += OnSessionChanged;
            _activeSession.PlaybackInfoChanged += OnSessionChanged;
        }
    }

    private void OnSessionChanged(GlobalSystemMediaTransportControlsSession sender, object args)
    {
        _thumbDirty = true;
        _ = RefreshAsync();
    }

    private async Task<MediaSnapshot?> TryReadThChLocalApiAsync()
    {
        try
        {
            using var resp = await _http.GetAsync("http://127.0.0.1:26538/api/v1/song");
            if (!resp.IsSuccessStatusCode) return null;
            var json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            string title = root.TryGetProperty("title", out var tEl) ? tEl.GetString() ?? "" : "";
            string artist = root.TryGetProperty("artist", out var aEl) ? aEl.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(title) && string.IsNullOrWhiteSpace(artist)) return null;

            string album = root.TryGetProperty("album", out var alEl) ? alEl.GetString() ?? "" : "";
            string imageSrc = root.TryGetProperty("imageSrc", out var imEl) ? imEl.GetString() ?? "" : "";
            bool isPaused = root.TryGetProperty("isPaused", out var pEl) && pEl.GetBoolean();
            double elapsed = root.TryGetProperty("elapsedSeconds", out var eEl) ? eEl.GetDouble() : 0;
            double duration = root.TryGetProperty("songDuration", out var dEl) ? Math.Max(1, dEl.GetDouble()) : 210;

            return new MediaSnapshot(
                true, title, artist, album, imageSrc, !isPaused, elapsed, duration, "th-ch/youtube-music");
        }
        catch
        {
            return null;
        }
    }

    private static async Task<(string dataUrl, bool isValidCover, ulong rawSize)> TryReadRealGsmtcCoverAsync(
        IRandomAccessStreamReference? thumbRef,
        ulong previousRawSize,
        bool alreadyHadValidCover)
    {
        if (thumbRef == null) return ("", false, 0);
        try
        {
            using var winrtStream = await thumbRef.OpenReadAsync();
            ulong rawSize = winrtStream.Size;
            if (rawSize == 0) return ("", false, 0);
            if (alreadyHadValidCover && rawSize == previousRawSize)
            {
                return ("", false, rawSize);
            }

            using var netStream = winrtStream.AsStreamForRead();
            using var rawBmp = new Bitmap(netStream);
            if (IsAppIconFallback(rawBmp))
            {
                return ("", false, rawSize);
            }

            using var cropped = CropBlackBorders(rawBmp);
            using var ms = new MemoryStream();
            cropped.Save(ms, ImageFormat.Png);
            return ("data:image/png;base64," + Convert.ToBase64String(ms.ToArray()), true, rawSize);
        }
        catch
        {
            return ("", false, 0);
        }
    }

    /// <summary>
    /// Detects browser/app fallback icons (e.g. Chrome's 236x236 transparent-corner logo)
    /// that Windows GSMTC temporarily emits right after a track skip before cover art arrives.
    /// </summary>
    public static bool IsAppIconFallback(Bitmap src)
    {
        int w = src.Width;
        int h = src.Height;
        if (w < 120 || h < 120) return true;

        var rect = new Rectangle(0, 0, w, h);
        var data = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        try
        {
            int stride = data.Stride;
            byte[] buf = new byte[stride * h];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);

            bool CornerHasTransparency(int sx, int sy)
            {
                int cw = Math.Min(10, w);
                int ch = Math.Min(10, h);
                for (int y = sy; y < sy + ch; y++)
                {
                    int row = y * stride;
                    for (int x = sx; x < sx + cw; x++)
                    {
                        if (buf[row + x * 4 + 3] < 245) return true;
                    }
                }
                return false;
            }

            int transparentCorners = 0;
            if (CornerHasTransparency(0, 0)) transparentCorners++;
            if (CornerHasTransparency(w - 10, 0)) transparentCorners++;
            if (CornerHasTransparency(0, h - 10)) transparentCorners++;
            if (CornerHasTransparency(w - 10, h - 10)) transparentCorners++;

            if (transparentCorners < 3) return false;

            int totalSampled = 0;
            int transparentSampled = 0;
            for (int y = 0; y < h; y += 2)
            {
                int row = y * stride;
                for (int x = 0; x < w; x += 2)
                {
                    totalSampled++;
                    if (buf[row + x * 4 + 3] < 245) transparentSampled++;
                }
            }

            return totalSampled > 0 && (transparentSampled / (double)totalSampled) > 0.02;
        }
        finally
        {
            src.UnlockBits(data);
        }
    }

    /// <summary>
    /// Removes dark pillarbox/letterbox padding bars around square album artwork.
    /// </summary>
    public static Bitmap CropBlackBorders(Bitmap src)
    {
        int w = src.Width;
        int h = src.Height;
        if (w < 32 || h < 32) return new Bitmap(src);

        var rect = new Rectangle(0, 0, w, h);
        var data = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int left = 0, right = w - 1, top = 0, bottom = h - 1;

        try
        {
            int stride = data.Stride;
            byte[] buf = new byte[stride * h];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);

            static bool IsDarkPixel(byte[] b, int idx)
            {
                return b[idx] < 20 && b[idx + 1] < 20 && b[idx + 2] < 20;
            }

            bool IsColumnDark(int x)
            {
                int dark = 0;
                for (int y = 0; y < h; y++)
                {
                    if (IsDarkPixel(buf, y * stride + x * 4)) dark++;
                }
                return dark >= h * 0.92;
            }

            bool IsRowDark(int y)
            {
                int dark = 0;
                int rowStart = y * stride;
                for (int x = 0; x < w; x++)
                {
                    if (IsDarkPixel(buf, rowStart + x * 4)) dark++;
                }
                return dark >= w * 0.92;
            }

            while (left < w / 3 && IsColumnDark(left)) left++;
            while (right > w - w / 3 && IsColumnDark(right)) right--;
            while (top < h / 3 && IsRowDark(top)) top++;
            while (bottom > h - h / 3 && IsRowDark(bottom)) bottom--;
        }
        finally
        {
            src.UnlockBits(data);
        }

        int cw = right - left + 1;
        int ch = bottom - top + 1;
        if (cw < 24 || ch < 24 || (left == 0 && right == w - 1 && top == 0 && bottom == h - 1))
        {
            return new Bitmap(src);
        }

        // If nearly square after trimming, make exact 1:1 square center crop
        if (Math.Abs(cw - ch) > 2 && Math.Min(cw, ch) >= 48)
        {
            int side = Math.Min(cw, ch);
            left += (cw - side) / 2;
            top += (ch - side) / 2;
            cw = side;
            ch = side;
        }

        return src.Clone(new Rectangle(left, top, cw, ch), PixelFormat.Format32bppArgb);
    }

    public async Task TogglePlayPauseAsync()
    {
        if (_activeSession != null)
        {
            await _activeSession.TryTogglePlayPauseAsync();
            await Task.Delay(120);
            await RefreshAsync();
        }
    }

    public async Task NextTrackAsync()
    {
        if (_activeSession != null)
        {
            _thumbDirty = true;
            await _activeSession.TrySkipNextAsync();
            await Task.Delay(250);
            await RefreshAsync();
            await Task.Delay(650);
            _thumbDirty = true;
            await RefreshAsync();
        }
    }

    public async Task PreviousTrackAsync()
    {
        if (_activeSession != null)
        {
            _thumbDirty = true;
            await _activeSession.TrySkipPreviousAsync();
            await Task.Delay(250);
            await RefreshAsync();
            await Task.Delay(650);
            _thumbDirty = true;
            await RefreshAsync();
        }
    }

    /// <summary>Jump to a point in the song (seconds from its start).</summary>
    public async Task SeekAsync(double seconds)
    {
        if (_activeSession == null) return;
        try
        {
            var tl = _activeSession.GetTimelineProperties();
            long ticks = tl.StartTime.Ticks + (long)(Math.Max(0, seconds) * TimeSpan.TicksPerSecond);
            await _activeSession.TryChangePlaybackPositionAsync(ticks);
            await Task.Delay(150);
            await RefreshAsync();
        }
        catch
        {
            // The player may not allow seeking
        }
    }

    private static MediaSnapshot IdleSnapshot() => new(
        false, "Nile Breeze Sessions", "Waiting for YouTube Music...",
        "Egyptian Countryside", "", false, 0, 210, "");

    public void Dispose()
    {
        _disposed = true;
        AttachSession(null);
        _http.Dispose();
        _coverHttp.Dispose();
        _refreshLock.Dispose();
    }
}
