using System.Net.Http;
using System.Text;
using System.Text.Json;

namespace TeaVinylFields;

internal static class Program
{
    public const string BridgeUrl = "http://localhost:47824/";

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Contains("--self-test", StringComparer.OrdinalIgnoreCase))
        {
            return RunSelfTestAsync().GetAwaiter().GetResult();
        }

        string? modeOverride = null;
        if (args.Contains("--windowed", StringComparer.OrdinalIgnoreCase)) modeOverride = "windowed";
        else if (args.Contains("--fullscreen", StringComparer.OrdinalIgnoreCase)) modeOverride = "fullscreen";
        else if (args.Contains("--wallpaper", StringComparer.OrdinalIgnoreCase)) modeOverride = "wallpaper";

        using var mutex = new Mutex(true, "TeaVinylFields_SingleInstance_Mutex", out bool createdNew);
        if (!createdNew)
        {
            // Already running: ask that copy to switch to the requested mode (e.g. full screen).
            if (modeOverride != null) SendToRunningCopy(modeOverride);
            return 0;
        }

        ApplicationConfiguration.Initialize();
        var settings = AppSettings.Load();
        RecordAppPath();

        using var form = new WallpaperForm(settings, modeOverride);
        using var tray = new TrayController(form);
        Application.Run(form);
        return 0;
    }

    /// <summary>Lets the Lively version's music helper find this app for its "full screen" button.</summary>
    private static void RecordAppPath()
    {
        try { File.WriteAllText(Path.Combine(AppSettings.DataFolder, "app-path.txt"), Environment.ProcessPath ?? ""); }
        catch { /* not fatal */ }
    }

    private static void SendToRunningCopy(string mode)
    {
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(3) };
            var body = new StringContent(JsonSerializer.Serialize(new { type = "displayMode", action = mode }), Encoding.UTF8, "application/json");
            http.PostAsync(BridgeUrl + "api/control", body).GetAwaiter().GetResult();
        }
        catch
        {
            // The running copy isn't answering; nothing else to do
        }
    }

    private static async Task<int> RunSelfTestAsync()
    {
        string webRoot = WallpaperForm.ResolveWebFolder();
        foreach (string f in new[] { "index.html", "js/main.js", "js/terrace.js", "js/helper.js" })
        {
            if (!File.Exists(Path.Combine(webRoot, f)))
            {
                Console.Error.WriteLine($"FAIL: missing {f} in {webRoot}");
                return 1;
            }
        }
        Console.WriteLine($"OK: scene files at {webRoot}");

        using (var raw = new Bitmap(320, 180))
        using (var g = Graphics.FromImage(raw))
        {
            g.Clear(Color.Black);
            using var b = new SolidBrush(Color.FromArgb(215, 130, 55));
            g.FillRectangle(b, 70, 0, 180, 180);
            using var cropped = MediaSessionService.CropBlackBorders(raw);
            if (cropped.Width < 176 || cropped.Width > 184) { Console.Error.WriteLine("FAIL: cover crop"); return 1; }
            Console.WriteLine($"OK: cover art crop {cropped.Width}x{cropped.Height}");
        }

        using (var meter = new AudioMeterService())
        {
            var s = meter.Sample();
            Console.WriteLine($"OK: audio meter (available={meter.IsAvailable}, peak={s.peak:F3})");
        }

        using (var media = new MediaSessionService())
        {
            await media.InitializeAsync();
            var c = media.Current;
            Console.WriteLine($"OK: media session (hasSession={c.HasSession}, playing={c.IsPlaying}, title={c.Title})");
        }

        using (var bridge = new LocalBridgeServer(() => new { ok = true, service = "TeaVinylFields" }, (_, _) => Task.CompletedTask))
        {
            bridge.Start();
            if (bridge.IsListening)
            {
                using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
                string json = await http.GetStringAsync($"{bridge.BaseUrl}api/state");
                if (!json.Contains("TeaVinylFields")) { Console.Error.WriteLine("FAIL: bridge"); return 1; }
                Console.WriteLine("OK: local bridge answers");
            }
            else Console.WriteLine("WARN: local bridge port 47824 is busy (another copy running?)");
        }

        Console.WriteLine("SELF_TEST_PASSED");
        return 0;
    }
}
