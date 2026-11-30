# Botxon tulkhuuruudiig NUUTSAAR tokhiruulna. Utga delgets deer kharagdakhgui, GitHub-d orokhgui.
# VS Code terminal deer:  powershell -ExecutionPolicy Bypass -File .\setup-botxon.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Read-Secret([string]$label) {
  $s = Read-Host $label -AsSecureString
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}

$key = Read-Secret 'BOTXON_GATEWAY_KEY (gw_live_...)'
if ($key -notmatch '^gw_live_\S+$') { Write-Host 'Aldaa: tulkhuur gw_live_ -eer ekhleh yostoi.' -ForegroundColor Red; exit 1 }
$secret = Read-Secret 'BOTXON_WEBHOOK_SECRET (whsec_...)'
if ($secret -notmatch '^whsec_\S+$') { Write-Host 'Aldaa: secret whsec_ -eer ekhleh yostoi.' -ForegroundColor Red; exit 1 }

# 1. .env.local (huuchin BOTXON_ moruudiig solino, busdyg ni khondokhgui)
$envFile = Join-Path $PSScriptRoot '.env.local'
$lines = @()
if (Test-Path $envFile) { $lines = @(Get-Content $envFile | Where-Object { $_ -notmatch '^\s*BOTXON_' }) }
$lines += 'BOTXON_GATEWAY_URL=https://botxon.chat'
$lines += "BOTXON_GATEWAY_KEY=$key"
$lines += "BOTXON_WEBHOOK_SECRET=$secret"
[IO.File]::WriteAllLines($envFile, $lines, (New-Object Text.UTF8Encoding($false)))
Write-Host '.env.local shinechlegdlee (zovkhon ene komp'yuter deer).' -ForegroundColor Green

# 2. Vercel (sensitive = dashboard deer ch dakhin unshigdakhgui, zovkhon server kharna)
if (Get-Command vercel -ErrorAction SilentlyContinue) {
  $ans = Read-Host 'Vercel production-d nemekh uu? (y/n)'
  if ($ans -eq 'y') {
    'https://botxon.chat' | vercel env add BOTXON_GATEWAY_URL production --force
    $key    | vercel env add BOTXON_GATEWAY_KEY production --sensitive --force
    $secret | vercel env add BOTXON_WEBHOOK_SECRET production --sensitive --force
    Write-Host 'Vercel-d nemegdlee. Dakhin deploy khiisnii daraa ajillana.' -ForegroundColor Green
  }
} else {
  Write-Host 'Vercel CLI alga. Vercel -> Settings -> Environment Variables-d garaar nemj, "Sensitive" gedgiig chagtlaarai.' -ForegroundColor Yellow
}

$key = $null; $secret = $null
