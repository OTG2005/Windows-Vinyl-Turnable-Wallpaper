@echo off
rem Starts Tea, Vinyl & Fields (builds it first if needed). Extra options: --fullscreen, --windowed, --wallpaper
set EXE="%~dp0app\TeaVinylFields.exe"
if not exist %EXE% set EXE="%~dp0src\TeaVinylFields\bin\Release\net8.0-windows10.0.19041.0\TeaVinylFields.exe"
if exist %EXE% (
  start "" %EXE% %*
) else (
  echo The app isn't built yet. Building it now...
  dotnet build "%~dp0src\TeaVinylFields\TeaVinylFields.csproj" -c Release --configfile "%~dp0nuget.config"
  set EXE="%~dp0src\TeaVinylFields\bin\Release\net8.0-windows10.0.19041.0\TeaVinylFields.exe"
  start "" "%~dp0src\TeaVinylFields\bin\Release\net8.0-windows10.0.19041.0\TeaVinylFields.exe" %*
)
