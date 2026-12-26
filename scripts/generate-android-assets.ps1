param(
  [string]$ResDir = (Join-Path $PSScriptRoot '..\android\app\src\main\res')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$ResDir = [System.IO.Path]::GetFullPath($ResDir)

function Draw-Integral($g, [float]$cx, [float]$cy, [float]$box, [System.Drawing.Color]$color) {
  # 用贝塞尔曲线绘制品牌 ∫ 符号，避免不同系统字体字形差异
  $x0 = [float]($cx - $box / 2)
  $y0 = [float]($cy - $box / 2)
  $px = { param([double]$u) [float]($x0 + $box * $u) }
  $py = { param([double]$v) [float]($y0 + $box * $v) }
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddBezier((& $px 0.82), (& $py 0.15), (& $px 0.73), (& $py 0.04), (& $px 0.58), (& $py 0.04), (& $px 0.52), (& $py 0.19))
  $path.AddBezier((& $px 0.52), (& $py 0.19), (& $px 0.45), (& $py 0.35), (& $px 0.55), (& $py 0.65), (& $px 0.48), (& $py 0.81))
  $path.AddBezier((& $px 0.48), (& $py 0.81), (& $px 0.42), (& $py 0.96), (& $px 0.27), (& $py 0.96), (& $px 0.18), (& $py 0.85))
  $pen = [System.Drawing.Pen]::new($color, [float]($box * 0.105))
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawPath($pen, $path)
  $pen.Dispose(); $path.Dispose()
}

function New-IndigoBrush([float]$x, [float]$y, [float]$w, [float]$h) {
  $rect = [System.Drawing.RectangleF]::new($x, $y, $w, $h)
  $c1 = [System.Drawing.Color]::FromArgb(255, 99, 102, 241)
  $c2 = [System.Drawing.Color]::FromArgb(255, 55, 48, 163)
  return [System.Drawing.Drawing2D.LinearGradientBrush]::new($rect, $c1, $c2, [float]45)
}

function Save-LegacyIcon([int]$size, [bool]$round) {
  $bmp = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)
  $pad = [float]($size * 0.03)
  $inner = [float]($size - 2 * $pad)
  $brush = New-IndigoBrush $pad $pad $inner $inner
  if ($round) {
    $g.FillEllipse($brush, [float]$pad, [float]$pad, $inner, $inner)
  } else {
    $g.FillRectangle($brush, [float]$pad, [float]$pad, $inner, $inner)
  }
  $gloss = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(26, 255, 255, 255))
  $g.FillEllipse($gloss, [float]($size * 0.08), [float]($size * 0.04), [float]($size * 0.75), [float]($size * 0.42))
  Draw-Integral $g ([float]($size / 2)) ([float]($size * 0.50)) ([float]($size * 0.72)) ([System.Drawing.Color]::White)
  $gloss.Dispose(); $brush.Dispose(); $g.Dispose()
  return $bmp
}

function Save-AdaptiveForeground([int]$size) {
  $bmp = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)
  Draw-Integral $g ([float]($size / 2)) ([float]($size * 0.50)) ([float]($size * 0.62)) ([System.Drawing.Color]::White)
  $g.Dispose()
  return $bmp
}

function Save-Splash([int]$w, [int]$h, [string]$path) {
  $bmp = [System.Drawing.Bitmap]::new($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $bgRect = [System.Drawing.RectangleF]::new(0, 0, [float]$w, [float]$h)
  $bg = [System.Drawing.Drawing2D.LinearGradientBrush]::new($bgRect, [System.Drawing.Color]::FromArgb(255, 245, 247, 255), [System.Drawing.Color]::FromArgb(255, 224, 231, 255), [float]90)
  $g.FillRectangle($bg, $bgRect)
  $bg.Dispose()
  $min = [Math]::Min($w, $h)
  $deco1 = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(34, 99, 102, 241))
  $g.FillEllipse($deco1, [float](-$min * 0.28), [float](-$min * 0.28), [float]($min * 0.85), [float]($min * 0.85))
  $g.FillEllipse($deco1, [float]($w - $min * 0.55), [float]($h - $min * 0.55), [float]($min * 0.95), [float]($min * 0.95))
  $deco1.Dispose()

  $badge = [float]($min * 0.34)
  $bx = [float](($w - $badge) / 2)
  $by = [float]($h * 0.40 - $badge / 2)
  $shadow = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(28, 49, 46, 129))
  $g.FillEllipse($shadow, [float]($bx + $badge * 0.06), [float]($by + $badge * 0.12), [float]($badge * 0.94), [float]($badge * 0.94))
  $shadow.Dispose()
  $ib = New-IndigoBrush $bx $by $badge $badge
  $g.FillEllipse($ib, $bx, $by, $badge, $badge)
  $ib.Dispose()
  Draw-Integral $g ([float]($w / 2)) ([float]($by + $badge * 0.50)) ([float]($badge * 0.72)) ([System.Drawing.Color]::White)

  $titleFont = [System.Drawing.Font]::new('Microsoft YaHei', [float]($min * 0.082), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $subFont = [System.Drawing.Font]::new('Microsoft YaHei', [float]($min * 0.040), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $sf = [System.Drawing.StringFormat]::new()
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $titleBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 49, 46, 129))
  $subBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 99, 102, 241))
  $titleY = [float]($by + $badge + $min * 0.055)
  $g.DrawString('高数刷题宝', $titleFont, $titleBrush, ([System.Drawing.RectangleF]::new(0, $titleY, [float]$w, [float]($min * 0.12))), $sf)
  $g.DrawString('高等数学 · 专升本', $subFont, $subBrush, ([System.Drawing.RectangleF]::new(0, [float]($titleY + $min * 0.105), [float]$w, [float]($min * 0.08))), $sf)
  $titleBrush.Dispose(); $subBrush.Dispose(); $sf.Dispose(); $titleFont.Dispose(); $subFont.Dispose(); $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$mipmap = @{ 'mdpi' = 48; 'hdpi' = 72; 'xhdpi' = 96; 'xxhdpi' = 144; 'xxxhdpi' = 192 }
$foreground = @{ 'mdpi' = 108; 'hdpi' = 162; 'xhdpi' = 216; 'xxhdpi' = 324; 'xxxhdpi' = 432 }
foreach ($density in $mipmap.Keys) {
  $dir = Join-Path $ResDir "mipmap-$density"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $size = $mipmap[$density]
  $bmp = Save-LegacyIcon $size $false
  $bmp.Save((Join-Path $dir 'ic_launcher.png'), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  $bmp = Save-LegacyIcon $size $true
  $bmp.Save((Join-Path $dir 'ic_launcher_round.png'), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  $bmp = Save-AdaptiveForeground $foreground[$density]
  $bmp.Save((Join-Path $dir 'ic_launcher_foreground.png'), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}

$splashes = @{
  'drawable/splash.png' = @(480, 320)
  'drawable-land-mdpi/splash.png' = @(480, 320)
  'drawable-land-hdpi/splash.png' = @(800, 480)
  'drawable-land-xhdpi/splash.png' = @(1280, 720)
  'drawable-land-xxhdpi/splash.png' = @(1600, 960)
  'drawable-land-xxxhdpi/splash.png' = @(1920, 1280)
  'drawable-port-mdpi/splash.png' = @(320, 480)
  'drawable-port-hdpi/splash.png' = @(480, 800)
  'drawable-port-xhdpi/splash.png' = @(720, 1280)
  'drawable-port-xxhdpi/splash.png' = @(960, 1600)
  'drawable-port-xxxhdpi/splash.png' = @(1280, 1920)
}
foreach ($rel in $splashes.Keys) {
  $full = Join-Path $ResDir $rel
  New-Item -ItemType Directory -Force -Path (Split-Path $full) | Out-Null
  $dims = $splashes[$rel]
  Save-Splash $dims[0] $dims[1] $full
}
Write-Output "[assets] 已生成 Android mipmap 图标与启动页资源：$ResDir"
