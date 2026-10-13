powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Manage-Siftwing.ps1" -Mode install -Manifest "%~dp0manifest.json" -CachedNodeArchive "%~dp0node-windows-x64.zip" -Offline %*
