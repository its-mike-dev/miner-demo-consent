param([Parameter(Mandatory=$true)][ValidatePattern('^https://')][string]$Url)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Miner Demo.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "$env:WINDIR\explorer.exe"
$shortcut.Arguments = $Url
$shortcut.IconLocation = (Join-Path $root 'public\miner-demo.ico')
$shortcut.Description = 'Miner Demo — майнинг только с согласия'
$shortcut.Save()
Write-Host "Created $shortcutPath"
