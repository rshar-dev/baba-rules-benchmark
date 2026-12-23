# Combines src/index.html and its scripts into one file, pilot.html.
$src = Join-Path $PSScriptRoot '../src'
$html = [IO.File]::ReadAllText((Join-Path $src 'index.html'))
foreach ($name in 'engine.js', 'levels.js', 'protocol.js') {
  $tag = "<script src=`"$name`"></script>"
  if (-not $html.Contains($tag)) { throw "Missing $tag" }
  $html = $html.Replace($tag, "<script>`n" + [IO.File]::ReadAllText((Join-Path $src $name)) + "</script>")
}
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '../pilot.html'), $html)
