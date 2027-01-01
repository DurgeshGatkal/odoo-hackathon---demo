# Starts CampusFix on this computer: Odoo in its own window, the website here.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$python = Join-Path $root 'venv\Scripts\python.exe'
if (-not (Test-Path $python)) { throw 'venv is missing. Follow the setup steps in README.md first.' }
if (-not (Test-Path (Join-Path $root 'odoo.conf'))) { throw 'odoo.conf is missing. Follow the setup steps in README.md first.' }

function Test-Odoo {
    try { Invoke-WebRequest 'http://127.0.0.1:8069/web/login' -UseBasicParsing -TimeoutSec 3 | Out-Null; $true } catch { $false }
}

if (Test-Odoo) {
    Write-Host 'Odoo is already running.'
} else {
    Write-Host 'Starting Odoo in a new window...'
    Start-Process $python -ArgumentList 'odoo\odoo-bin', '-c', 'odoo.conf' -WorkingDirectory $root
    $tries = 0
    while (-not (Test-Odoo)) {
        $tries++
        if ($tries -gt 60) { throw 'Odoo did not start. Read the messages in its window.' }
        Start-Sleep -Seconds 1
    }
}

Set-Location (Join-Path $root 'campusfix-web')
if (-not (Test-Path 'node_modules')) { npm.cmd ci }
Write-Host 'Website: http://localhost:5173   Odoo screens: http://localhost:8069'
npm.cmd run dev
