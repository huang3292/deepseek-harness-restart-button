param([int]$InitialDelayMs = 700)

Start-Sleep -Milliseconds $InitialDelayMs

$selfPid = $PID
$parentPid = 0
$cs = Get-CimInstance Win32_Process -Filter "ProcessId=$selfPid"
if ($cs) { $parentPid = $cs.ParentProcessId }

function Is-Child($proc, $ancestorId, $depth) {
  if ($depth -gt 12) { return $false }
  $p = $proc.ParentProcessId
  while ($p -and $p -ne 0) {
    if ($p -eq $ancestorId) { return $true }
    $next = Get-CimInstance Win32_Process -Filter "ProcessId=$p"
    if (-not $next) { return $false }
    $p = $next.ParentProcessId
    $depth++
  }
  return $false
}

function Kill-DshProcesses {
  $targets = Get-CimInstance Win32_Process | Where-Object {
    $_.Name -like '*DeepSeek Harness*' -and $_.ProcessId -ne $selfPid -and $_.ProcessId -ne $parentPid
  }
  foreach ($t in $targets) {
    try { taskkill /F /PID $t.ProcessId /T 2>$null } catch {}
  }
}

Kill-DshProcesses

# Ensure any stragglers are gone before relaunch
Start-Sleep -Milliseconds 800

$installDir = Split-Path -Parent $PSCommandPath
$exePath = Join-Path $installDir 'DeepSeek Harness.exe'
if (-not (Test-Path $exePath)) {
  $exePath = 'C:\Users\Administrator\AppData\Local\Programs\DeepSeek Harness\DeepSeek Harness.exe'
}

if (Test-Path $exePath) {
  Start-Process -FilePath $exePath
}

exit 0
