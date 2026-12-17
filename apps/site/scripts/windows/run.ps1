param([string]$Script, [string[]]$NodeArgs)
# Windows lane wrapper (scripts/windows/lane.mjs runs it over ssh): one node script with a 70 s hard limit. Processes
# are stopped by the ids this run recorded and nothing else: the node script's own id, and the browser id the script
# wrote to browser.pid (checked to be an msedge.exe or chrome.exe started after this run began, so a reused id is never stopped).
# Nothing is ever stopped by name or command-line pattern.
$dir = $PSScriptRoot
$a = @((Join-Path $dir $Script)) + $NodeArgs
$t0 = Get-Date
$pidFile = Join-Path $dir 'browser.pid'
Remove-Item $pidFile -ErrorAction SilentlyContinue
$p = Start-Process node -ArgumentList ($a | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }) -PassThru -NoNewWindow -WorkingDirectory $dir
if (-not $p.WaitForExit(70000)) { "OUTER WATCHDOG: killing $($p.Id)"; taskkill /PID $p.Id /T /F | Out-Null }
Start-Sleep -Milliseconds 800
if (Test-Path $pidFile) {
  $bid = [int](Get-Content $pidFile -Raw)
  $b = Get-Process -Id $bid -ErrorAction SilentlyContinue
  if ($b -and $b.ProcessName -in @('msedge', 'chrome') -and $b.StartTime -ge $t0) { "LEFTOVER browser stopped by its recorded id $bid"; taskkill /PID $bid /T /F | Out-Null }
  Remove-Item $pidFile -ErrorAction SilentlyContinue
}
