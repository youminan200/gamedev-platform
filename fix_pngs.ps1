Add-Type -AssemblyName System.Drawing

$assetsDir = "E:\gamedev-platform\expo-client\assets"
$files = Get-ChildItem -Path $assetsDir -Filter "*.png"
$fixed = 0

foreach ($f in $files) {
  $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
  $isPng = ($bytes.Length -ge 8 -and $bytes[0] -eq 0x89 -and $bytes[1] -eq 0x50 -and $bytes[2] -eq 0x4E -and $bytes[3] -eq 0x47)
  if (-not $isPng) {
    Write-Host "[FIXING] $($f.Name) is NOT a real PNG (header: $($bytes[0..3] -join ' ')) -> converting to real PNG..."
    $tmpPath = "$($f.FullName).real.png"
    $ms = New-Object System.IO.MemoryStream(,$bytes)
    try {
      $img = [System.Drawing.Image]::FromStream($ms)
      $bmp = New-Object System.Drawing.Bitmap($img)
      $bmp.Save($tmpPath, [System.Drawing.Imaging.ImageFormat]::Png)
      $bmp.Dispose()
      $img.Dispose()
      $ms.Dispose()
      Move-Item -Path $tmpPath -Destination $f.FullName -Force
      $fixed++
      Write-Host "[OK] Converted $($f.Name) to genuine PNG!"
    } catch {
      $ms.Dispose()
      Write-Host "[ERROR] Could not convert $($f.Name): $_"
      exit 1
    }
  } else {
    Write-Host "[OK] $($f.Name) is already a valid PNG."
  }
}

Write-Host "PNG check complete. Fixed $fixed file(s)."

