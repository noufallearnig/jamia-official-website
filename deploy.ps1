param(
  [string]$Message = "Production update"
)
Write-Host "Building production bundle..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { Write-Error "Build failed!"; exit 1 }

Write-Host "Pushing to GitHub (noufallearnig/jamia-official-website)..." -ForegroundColor Green
git add .
git commit -m $Message
git push origin main
Write-Host "Done! Render will auto-deploy in ~30 seconds." -ForegroundColor Yellow
