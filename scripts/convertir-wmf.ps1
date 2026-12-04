# Convierte los gráficos WMF del PPSX (data/raw/media/*.wmf) a PNG con GDI+ de Windows.
# Los PNG quedan junto al original (imageNN.wmf.png) y después `npm run datos:medios` los pasa a WebP.
# Uso (Windows PowerShell): powershell -ExecutionPolicy Bypass -File scripts/convertir-wmf.ps1
# Es el único paso que necesita Windows: el resto del pipeline corre en Node.

Add-Type -AssemblyName System.Drawing
$media = Join-Path $PSScriptRoot "..\data\raw\media"
$archivos = Get-ChildItem -Path $media -Filter *.wmf
if (-not $archivos) { Write-Host "No hay archivos WMF en $media"; exit 0 }

# En la presentación algunos WMF se muestran estirados (el marco del archivo no tiene la proporción con
# la que se dibujó). Se usa la proporción con la que aparecen en la diapositiva sin recorte, si la hay.
$diapositivas = (Get-Content (Join-Path $PSScriptRoot "..\data\raw\slides.json") -Raw -Encoding UTF8 | ConvertFrom-Json).slides

foreach ($f in $archivos) {
  $mf = [System.Drawing.Imaging.Metafile]::new($f.FullName)
  $aspecto = $mf.Width / $mf.Height
  $enDiapositiva = $diapositivas | ForEach-Object { $_.pictures } | Where-Object { $_.media -eq $f.Name -and -not $_.crop } | Select-Object -First 1
  if ($enDiapositiva) { $aspecto = $enDiapositiva.pos.w / $enDiapositiva.pos.h }
  # Los esquemas altos van a 1600 px de ancho; los apaisados, a 2400 para que el texto chico se lea.
  $ancho = if ($aspecto -lt 1) { 1600 } else { 2400 }
  $alto = [int][Math]::Round($ancho / $aspecto)
  $bmp = [System.Drawing.Bitmap]::new($ancho, $alto)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::White)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($mf, 0, 0, $ancho, $alto)
  $destino = "$($f.FullName).png"
  $bmp.Save($destino, [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Host "$($f.Name) -> $([System.IO.Path]::GetFileName($destino)) (${ancho}x$alto)"
  $g.Dispose(); $bmp.Dispose(); $mf.Dispose()
}
