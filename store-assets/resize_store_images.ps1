Add-Type -AssemblyName System.Drawing

function Resize-Exact {
  param(
    [string]$Src,
    [string]$Dst,
    [int]$W,
    [int]$H,
    [string]$Fmt = "jpg"
  )
  if (!(Test-Path $Src)) {
    Write-Host "[SKIP] Not found: $Src"
    return
  }
  $img = [System.Drawing.Image]::FromFile($Src)
  $bmp = New-Object System.Drawing.Bitmap($W, $H)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

  # Cover-fit crop so aspect ratio is never distorted
  $srcRatio = $img.Width / [double]$img.Height
  $dstRatio = $W / [double]$H
  if ($srcRatio -gt $dstRatio) {
    $cropH = $img.Height
    $cropW = [int][Math]::Round($img.Height * $dstRatio)
    $cropX = [int][Math]::Floor(($img.Width - $cropW) / 2)
    $cropY = 0
  } else {
    $cropW = $img.Width
    $cropH = [int][Math]::Round($img.Width / $dstRatio)
    $cropX = 0
    $cropY = [int][Math]::Floor(($img.Height - $cropH) / 2)
  }

  $srcRect = New-Object System.Drawing.Rectangle($cropX, $cropY, $cropW, $cropH)
  $dstRect = New-Object System.Drawing.Rectangle(0, 0, $W, $H)
  $g.DrawImage($img, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

  if ($Fmt -eq "png") {
    $bmp.Save($Dst, [System.Drawing.Imaging.ImageFormat]::Png)
  } else {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 90L)
    $bmp.Save($Dst, $codec, $ep)
  }

  $g.Dispose()
  $bmp.Dispose()
  $img.Dispose()
  $kb = [Math]::Round((Get-Item $Dst).Length / 1KB)
  Write-Host "[OK] $(Split-Path $Dst -Leaf) -> ${W}x${H} (${kb} KB)"
}

$outDir = "E:\gamedev-platform\store-assets"
$brainDir = "C:\Users\youmi\.gemini\antigravity\brain\88297126-1625-41a1-9f32-ec297c1068b7"

# 1. 대표 아이콘 (512x512 PNG — 갤럭시 스토어 / 원스토어 / 구글 플레이 공용)
$iconSrc = "$brainDir\.user_uploaded\media_1797275659287_aaed341d.jpg"
if (!(Test-Path $iconSrc)) { $iconSrc = "E:\gamedev-platform\expo-client\assets\icon.png" }
Resize-Exact -Src $iconSrc -Dst "$outDir\1_icon_512x512.png" -W 512 -H 512 -Fmt "png"

# 2A. 갤럭시 스토어 커버 이미지 & 구글 플레이 그래픽 (1024x500 JPG)
Resize-Exact -Src "$brainDir\store_banner_1797275716944.jpg" -Dst "$outDir\2_galaxy_cover_1024x500.jpg" -W 1024 -H 500 -Fmt "jpg"

# 2B. 원스토어 그래픽 이미지 (1024x578 JPG)
Resize-Exact -Src "$brainDir\store_banner_1797275716944.jpg" -Dst "$outDir\2_graphic_1024x578.jpg" -W 1024 -H 578 -Fmt "jpg"

# 3~6. 앱 스크린샷 4장 (720x1280, 9:16 — 갤럭시 스토어 4장 권장 규격 완벽 충족!)
Resize-Exact -Src "$brainDir\screenshot_1_showcase_1797275727493.jpg" -Dst "$outDir\3_screenshot1_720x1280.jpg" -W 720 -H 1280 -Fmt "jpg"
Resize-Exact -Src "$brainDir\screenshot_2_tools_1797275727206.jpg" -Dst "$outDir\4_screenshot2_720x1280.jpg" -W 720 -H 1280 -Fmt "jpg"
Resize-Exact -Src "$brainDir\devground_gamejam_screenshot_v2_1797402050587.jpg" -Dst "$outDir\5_screenshot3_720x1280.jpg" -W 720 -H 1280 -Fmt "jpg"
Resize-Exact -Src "$brainDir\devground_pixel_workshop_store_screenshot_1797402023921.jpg" -Dst "$outDir\6_screenshot4_720x1280.jpg" -W 720 -H 1280 -Fmt "jpg"

Write-Host ""
Write-Host "ALL DONE! Galaxy Store (512x512, 1024x500, 4 screenshots) ready!"
