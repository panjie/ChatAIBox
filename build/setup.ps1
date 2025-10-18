# ChatAIBox build environment bootstrapper (Windows / PowerShell)
# Usage: right-click -> Run with PowerShell, or: pwsh -File build/setup.ps1

param(
  [switch]$SkipNpmInstall
)

function Write-Header($text) {
  Write-Host "`n=== $text ===" -ForegroundColor Cyan
}

function Test-Command($name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  return $null -ne $cmd
}

function Require-Command($name, $installHint) {
  if (-not (Test-Command $name)) {
    Write-Host "[Missing] $name" -ForegroundColor Red
    Write-Host "  -> $installHint" -ForegroundColor Yellow
    return $false
  }
  else {
    Write-Host "[OK] $name present" -ForegroundColor Green
    return $true
  }
}

Write-Header "ChatAIBox Environment Check"

# 1) Node.js + npm
$nodeOk = Require-Command "node" "Install Node.js LTS (>= 18): https://nodejs.org/en/download"
$npmOk  = Require-Command "npm"  "npm comes with Node.js; reinstall Node.js if missing."

if ($nodeOk) {
  try {
    $nodeVer = (node -v) -replace "v",""
    [version]$v = $nodeVer
    if ($v.Major -lt 18) {
      Write-Host "Node.js >= 18 required. Found: $nodeVer" -ForegroundColor Red
      $nodeOk = $false
    } else {
      Write-Host "Node.js version: $nodeVer" -ForegroundColor Green
    }
  } catch {
    Write-Host "Unable to parse Node.js version." -ForegroundColor Yellow
  }
}

# 2) Rust toolchain
$rustupOk = Require-Command "rustup" "Install Rust via rustup: https://www.rust-lang.org/tools/install"
$cargoOk  = Require-Command "cargo"  "cargo is installed by rustup; reinstall if missing."

if ($rustupOk) {
  Write-Host "Ensuring Rust stable toolchain..." -ForegroundColor Cyan
  try { rustup default stable | Out-Null } catch { }
  try { rustup update stable | Out-Null } catch { }

  Write-Host "Adding wasm32-unknown-unknown target (optional)..." -ForegroundColor Cyan
  try { rustup target add wasm32-unknown-unknown | Out-Null } catch { }
}

# 3) Windows build prerequisites for Tauri
Write-Header "Windows prerequisites (Tauri)"
Write-Host "- Visual Studio 2022 Build Tools: Desktop development with C++" -ForegroundColor Gray
Write-Host "  Download: https://visualstudio.microsoft.com/visual-cpp-build-tools/" -ForegroundColor Gray
Write-Host "- WebView2 Runtime (Evergreen)" -ForegroundColor Gray
Write-Host "  Download: https://developer.microsoft.com/microsoft-edge/webview2/#download-section" -ForegroundColor Gray

# Quick probes (best-effort)
$clPath = (Get-Command cl.exe -ErrorAction SilentlyContinue)
if ($null -eq $clPath) {
  Write-Host "[Hint] cl.exe not found in PATH; ensure C++ Build Tools are installed." -ForegroundColor Yellow
} else {
  Write-Host "[OK] cl.exe detected: $($clPath.Source)" -ForegroundColor Green
}

# 4) Tauri CLI
Write-Header "Tauri CLI"
if (-not (Test-Command npx)) {
  Write-Host "npx not found; please ensure npm is installed correctly." -ForegroundColor Yellow
} else {
  try {
    $tauriVer = (npx --no-install tauri -V) 2>$null
    if ($LASTEXITCODE -eq 0 -and $tauriVer) {
      Write-Host "[OK] Tauri CLI available via npx: $tauriVer" -ForegroundColor Green
    } else {
      Write-Host "[Info] Tauri CLI will be available after npm install (devDependency)." -ForegroundColor Yellow
    }
  } catch {
    Write-Host "[Info] Tauri CLI will be available after npm install (devDependency)." -ForegroundColor Yellow
  }
}

# 5) npm install (@tauri-apps/cli devDependency)
if ($nodeOk -and $npmOk) {
  if ($SkipNpmInstall) {
    Write-Host "Skipping npm install per flag." -ForegroundColor Yellow
  } else {
    Write-Header "Installing npm dependencies"
    try {
      npm install
      if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] npm dependencies installed." -ForegroundColor Green
      } else {
        Write-Host "[Error] npm install failed with exit code $LASTEXITCODE" -ForegroundColor Red
      }
    } catch {
      Write-Host "[Error] npm install failed: $($_.Exception.Message)" -ForegroundColor Red
    }
  }
}

Write-Header "All set"
Write-Host "Dev run:    npm run dev" -ForegroundColor Cyan
Write-Host "Build app:  npm run build" -ForegroundColor Cyan
Write-Host "Artifacts:  src-tauri/target/release/bundle/" -ForegroundColor Cyan

