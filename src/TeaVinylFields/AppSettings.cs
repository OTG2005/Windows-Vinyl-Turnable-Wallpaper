using System.Text.Json;

namespace TeaVinylFields;

/// <summary>What the app itself remembers. The scene keeps its own settings (time of day, frame, lights...) in the web view.</summary>
public sealed class AppSettings
{
    private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = true };

    public string DisplayMode { get; set; } = "wallpaper";       // wallpaper | fullscreen | windowed
    public string FilterMode { get; set; } = "ytm_and_browsers"; // ytm_and_browsers | all
    public bool AudioReactive { get; set; } = true;
    public bool DesktopClicks { get; set; } = true;

    public static string DataFolder
    {
        get
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TeaVinylFields");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static string SettingsFilePath => Path.Combine(DataFolder, "app-settings.json");

    public static AppSettings Load()
    {
        try
        {
            if (File.Exists(SettingsFilePath))
            {
                return JsonSerializer.Deserialize<AppSettings>(File.ReadAllText(SettingsFilePath)) ?? new AppSettings();
            }
        }
        catch
        {
            // Fall back to defaults on a corrupted file
        }
        return new AppSettings();
    }

    public void Save()
    {
        try
        {
            File.WriteAllText(SettingsFilePath, JsonSerializer.Serialize(this, JsonOpts));
        }
        catch
        {
            // Not fatal
        }
    }
}
