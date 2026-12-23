# Serves the repo on this computer only. Needed for the tests and results pages.
param([int]$Port = 8377)
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\', '/')
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.csv' = 'text/csv; charset=utf-8' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Output "Tests:   http://localhost:$Port/tests/index.html"
Write-Output "Results: http://localhost:$Port/results/index.html"
Write-Output 'Press Ctrl+C to stop.'
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $relative = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    $file = [IO.Path]::GetFullPath((Join-Path $root $relative))
    $inside = $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar)
    $type = $types[[IO.Path]::GetExtension($file)]
    if ($inside -and $type -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $ctx.Response.ContentType = $type
      $ctx.Response.Headers.Add('Cache-Control', 'no-store')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $ctx.Response.StatusCode = 404 }
  } catch { } finally { $ctx.Response.Close() }
}
