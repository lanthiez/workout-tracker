# Stop Workbook Tracker Locally

Write-Host "Stopping application processes..." -ForegroundColor Yellow

# Stop processes listening on known ports
$ports = @(8000, 5173)

foreach ($port in $ports) {
    $process = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    if ($process) {
        Write-Host "Stopping process on port $port..." -ForegroundColor Red
        Stop-Process -Id $process.OwningProcess -Force
    }
}

Write-Host "Done." -ForegroundColor Green
