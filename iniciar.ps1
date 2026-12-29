# Servidor local del dashboard. Solo es visible desde este computador.
param([int]$Puerto = 8080, [switch]$SinAbrir)
$raiz = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\') + '\'
$tipos = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.webp'='image/webp' }
$clave = ""
$env_ = Join-Path $raiz ".env"
if (Test-Path -LiteralPath $env_) { foreach ($l in [IO.File]::ReadAllLines($env_)) { if ($l -match "^\s*SUPABASE_ANON_KEY\s*=\s*([\w.\-]+)\s*$") { $clave = $Matches[1] } } }
if (-not $clave) { Write-Host "Aviso: falta SUPABASE_ANON_KEY en el archivo .env, no se cargaran datos." }
$srv = New-Object Net.HttpListener
$srv.Prefixes.Add("http://localhost:$Puerto/")
try { $srv.Start() } catch { Write-Host "El puerto $Puerto ya esta en uso: el dashboard probablemente ya esta abierto."; if (-not $SinAbrir) { Start-Process "http://localhost:$Puerto" }; exit 1 }
Write-Host "Dashboard en http://localhost:$Puerto (cierre esta ventana para detenerlo)"
if (-not $SinAbrir) { Start-Process "http://localhost:$Puerto" }
while ($srv.IsListening) {
  $c = $srv.GetContext()
  try {
    $ruta = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $ruta) { $ruta = 'index.html' }
    $archivo = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
    $tipo = $tipos[[IO.Path]::GetExtension($archivo).ToLower()]
    if ($archivo.StartsWith($raiz) -and $tipo -and (Test-Path -LiteralPath $archivo -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($archivo)
      if ($clave -and $archivo -eq ($raiz + "js\config.js")) { # solo en este computador
        $b = [Text.Encoding]::UTF8.GetBytes([Text.Encoding]::UTF8.GetString($b).Replace("apiKey: ''", "apiKey: '$clave'"))
      }
      $c.Response.ContentType = $tipo
      $c.Response.Headers.Add('Cache-Control', 'no-store')
      $c.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
