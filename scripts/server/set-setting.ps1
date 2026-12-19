# Sets one of the site's settings on the server from the clipboard (docs/DEPLOY.md, Settings): copy the value, then
#   powershell -ExecutionPolicy Bypass -File scripts\server\set-setting.ps1 SETTING_NAME [-NoRestart]
# It's sent straight to /etc/gys/app.env over SSH, never shown; the clipboard is cleared and the app restarts to read it (-NoRestart:
# not yet, for setting several in a row; the last one restarts).
param([Parameter(Mandatory = $true)][string]$Name, [switch]$NoRestart)
$ErrorActionPreference = 'Stop'
$server = if ($env:GYS_SERVER) { $env:GYS_SERVER } else { 'ubuntu@141.148.59.22' }
$key = "$env:USERPROFILE\.ssh\oracle-gys-app"
$ssh = 'C:\Program Files\Git\usr\bin\ssh.exe'   # Git's ssh: Windows' own refuses a key file it thinks others can read
$scp = 'C:\Program Files\Git\usr\bin\scp.exe'
if ($Name -notmatch '^[A-Z][A-Z0-9_]*$') { Write-Host "$Name isn't a setting name."; exit 1 }
$clip = $null
for ($i = 0; $i -lt 5 -and -not $clip; $i++) { try { $clip = Get-Clipboard -Raw -ErrorAction Stop } catch { Start-Sleep -Milliseconds 300 } }
if (-not $clip -or -not $clip.Trim()) { Write-Host 'The clipboard is empty: copy the value first.'; exit 1 }
& $scp -q -i $key "$PSScriptRoot\set_env.py" "${server}:/tmp/set_env.py"
# Windows PowerShell pipes text to a program with $OutputEncoding, which can put a byte-order mark first: UTF-8 without one.
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$restart = if ($NoRestart) { "echo 'not restarted yet'" } else { "sudo systemctl restart gys-app && echo 'the app restarted'" }
$clip.Trim() | & $ssh -i $key -o BatchMode=yes $server "sudo python3 /tmp/set_env.py $Name /etc/gys/app.env quote && rm -f /tmp/set_env.py && $restart"
Remove-Variable clip
Set-Clipboard -Value ' '
Write-Host 'Done; the clipboard is cleared.'
