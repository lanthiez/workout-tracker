# Start Workbook Tracker Locally

Write-Host "Checking dependencies..." -ForegroundColor Cyan

# Install dependencies if node_modules are missing
if (!(Test-Path ".\server\node_modules")) {
    Write-Host "Installing server dependencies..." -ForegroundColor Yellow
    pushd server
    npm install
    popd
}

if (!(Test-Path ".\client\node_modules")) {
    Write-Host "Installing client dependencies..." -ForegroundColor Yellow
    pushd client
    npm install
    popd
}

Write-Host "Starting Server (Port 8000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd server; npm run dev"

Write-Host "Starting Client (Port 5173)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd client; npm run dev"

Write-Host "Application is starting in new windows." -ForegroundColor Cyan
Write-Host "Server: http://localhost:8000"
Write-Host "Client: http://localhost:5173"
