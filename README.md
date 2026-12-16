# Tea, Vinyl & Fields — the app

The rooftop terrace wallpaper as its own Windows app, without Lively.

It sits behind your desktop icons like a normal wallpaper, reads what's playing
(YouTube Music in Chrome or Edge, or any player that shows up in Windows' media
controls), and lets the turntable control it: previous, play/pause and next
buttons, click the arm or label to pause, click a groove to jump in the song.
The VU needle follows the actual sound coming out of your PC.

## Run it

Double-click `Start-TeaVinylFields.bat` (or `app\TeaVinylFields.exe`).

Turn Lively off first (or set it to no wallpaper), so the two don't stack.

## Full screen

- Tray icon → **Show the terrace → Full screen**, or double-click the tray icon
- ⚙ on the scene → **Open full screen**
- F11 inside the scene
- `Start-TeaVinylFields.bat --fullscreen`

Press **Esc** to go back to the wallpaper.

## Tray menu

Now playing; play/pause, previous, next; show as wallpaper, full screen or in a
window; scene settings; time of day, lantern and burner shortcuts; needle and
glow follow the music; clicks on the desktop reach the terrace; music source
(YouTube Music and browsers, or any player); start with Windows; quit.

While a game or a full-screen video covers the desktop, the scene pauses to save
your GPU.

## Where things are kept

`%LOCALAPPDATA%\TeaVinylFields`: the app's settings, its log, and the scene's own
settings (web view storage).

## Build from source

Needs the .NET 8 SDK. `Start-TeaVinylFields.bat` builds it if `app\` is missing, or:

    dotnet build src\TeaVinylFields\TeaVinylFields.csproj -c Release --configfile nuget.config

`web\` is the same scene as the Lively wallpaper (`LivelyInfo.json` is in there too).

Options: `--wallpaper`, `--fullscreen`, `--windowed`, `--self-test`.
