$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$project = Split-Path -Parent $PSScriptRoot
$assistantDir = Join-Path $project '.generated/assistant'
$runtimeDir = Join-Path $assistantDir 'runtime'
$model = Join-Path $assistantDir 'Qwen3-1.7B-Q4_K_M.gguf'
$runtimeZip = Join-Path $assistantDir 'llama-b6766.zip'
$runtimeUrl = 'https://github.com/ggml-org/llama.cpp/releases/download/b6766/llama-b6766-bin-win-cpu-x64.zip'
$modelUrl = 'https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF/resolve/daeb8e2d528a760970442092f6bf1e55c3b659eb/Qwen3-1.7B-Q4_K_M.gguf?download=true'

if ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne [System.Runtime.InteropServices.Architecture]::X64) {
    throw 'This setup script requires Windows x64.'
}
New-Item -ItemType Directory -Force -Path $assistantDir | Out-Null

function Receive-VerifiedFile($uri, $path, $sha) {
    if ((Test-Path -LiteralPath $path -PathType Leaf) -and (Get-FileHash -LiteralPath $path).Hash -eq $sha) { return }
    $partial = "$path.download"
    curl.exe --location --fail --silent --show-error --retry 2 --max-time 720 --output $partial $uri
    if ($LASTEXITCODE -ne 0) { throw "Download failed for $path" }
    if ((Get-FileHash -LiteralPath $partial).Hash -ne $sha) { throw "Checksum mismatch for $path" }
    Move-Item -LiteralPath $partial -Destination $path -Force
}

if (-not (Test-Path -LiteralPath (Join-Path $runtimeDir 'llama-server.exe') -PathType Leaf)) {
    Write-Output 'Downloading llama.cpp CPU runtime'
    Receive-VerifiedFile $runtimeUrl $runtimeZip '70fe55883655cfca9df4f5580b601fab513b4ca4b31dbe63a33dcb741db44e87'
    Expand-Archive -LiteralPath $runtimeZip -DestinationPath $runtimeDir -Force
}
Write-Output 'Downloading or verifying Qwen3 model (1.28 GB)'
Receive-VerifiedFile $modelUrl $model 'd2387ca2dbfee2ffabce7120d3770dadca0b293052bc2f0e138fdc940d9bc7b5'
$keyFile = Join-Path $assistantDir 'server-key'
if (-not (Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    node -e "const {randomBytes}=require('node:crypto');require('node:fs').writeFileSync(process.argv[1],randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});" $keyFile
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare local model authentication' }
}
Write-Output 'Local question model is installed.'
