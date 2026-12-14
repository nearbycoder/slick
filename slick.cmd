@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
set "action=%~1"
if not defined action set "action=build"
if /i "%action%"=="help" (
  echo slick.cmd build ^| game PROJECT.json ^| oil ^| run ^| check ^| audio ^| bootstrap
  exit /b 0
)
set "known="
for %%a in (build game oil run check audio bootstrap) do if /i "%%a"=="%action%" set known=1
if not defined known (
  echo Unknown command. Try slick.cmd help.
  exit /b 2
)
set "cache=.cache\slick-windows-x64-0.4.1"
set "job=%cache%\job-%RANDOM%-%RANDOM%"
if not exist dist mkdir dist
if not exist "%cache%" mkdir "%cache%"
mkdir "%job%" || exit /b 1
set "seed=%cache%\oil.exe"
if not exist "%seed%" call :install
if not exist "%seed%" goto failed
if /i "%action%"=="bootstrap" goto tools
if not exist "%cache%\compiler.exe" goto tools
if not exist "%cache%\pack.exe" goto tools
if not exist "%cache%\local.exe" goto tools
if exist "%cache%\compiler.wasm" goto ready

:tools
"%seed%" build tools/windows.oil -o "%job%\local.exe" || goto failed
"%seed%" build tools/oil/wasm/source.oil tools/oil/wasm/binary.oil tools/oil/wasm/compile.oil -o "%job%\compiler.exe" || goto failed
"%job%\local.exe" "%job%\lib.oil" tools/oil/json/strings.oil tools/oil/json/parse.oil tools/oil/json/navigation.oil tools/oil/codec/common.oil tools/oil/codec/base64.oil || goto failed
"%seed%" build "%job%\lib.oil" tools/pack.oil -o "%job%\pack.exe" || goto failed
"%job%\pack.exe" --compiler > "%job%\compiler.oil" || goto failed
"%job%\compiler.exe" --runtime "%job%\compiler.oil" -o "%job%\compiler.wasm" || goto failed
for %%f in (local.exe compiler.exe pack.exe compiler.wasm) do (
  move /y "%job%\%%f" "%cache%\%%f" >nul || goto failed
)
echo OIL is ready in %cache%
if /i "%action%"=="bootstrap" goto done

:ready
if /i "%action%"=="audio" goto audio
"%cache%\pack.exe" > "%job%\sources.txt" || goto failed
set "sources="
set "native="
for /f "usebackq delims=" %%f in ("%job%\sources.txt") do (
  set "sources=!sources! %%f"
  if not "%%f"=="examples/beat/main.oil" set "native=!native! %%f"
)
"%cache%\compiler.exe" --runtime --locations %sources% -o "%job%\slick.wasm" || goto failed
if /i "%action%"=="oil" goto wasm
set "art="
for /f "delims=" %%f in ('dir /b /on assets\art\*.svg') do set "art=!art! assets/art/%%f"
if /i "%action%"=="game" goto game
"%cache%\pack.exe" "%job%\slick.wasm" "%job%\index.html" "%cache%\compiler.wasm" %art% || goto failed
move /y "%job%\index.html" "dist\index.html" >nul || goto failed
:wasm
move /y "%job%\slick.wasm" "dist\slick.wasm" >nul || goto failed
for %%f in (dist\slick.wasm) do echo %%f  %%~zf bytes
if /i "%action%"=="oil" goto done
if /i "%action%"=="game" goto done
for %%f in (dist\index.html) do echo %%f  %%~zf bytes
if /i "%action%"=="run" start "" "dist\index.html"
if /i "%action%"=="check" goto check
goto done

:game
if not exist "%~2" (
  echo Usage: slick.cmd game PROJECT.json
  goto failed
)
"%cache%\pack.exe" --project "%job%\script.oil" "%job%\scene.json" < "%~2" || goto failed
"%cache%\pack.exe" --kit > "%job%\kit.txt" || goto failed
set "kit="
for /f "usebackq delims=" %%f in ("%job%\kit.txt") do set "kit=!kit! %%f"
"%cache%\compiler.exe" --runtime --locations %kit% "%job%\script.oil" -o "%job%\game.wasm" || goto failed
"%cache%\pack.exe" "%job%\slick.wasm" "%job%\game.html" --game "%job%\game.wasm" %art% < "%job%\scene.json" || goto failed
move /y "%job%\game.html" "dist\game.html" >nul || goto failed
for %%f in (dist\game.html) do echo %%f  %%~zf bytes
goto wasm

:check
"%cache%\pack.exe" --kit > "%job%\kit.txt" || goto failed
"%cache%\pack.exe" --scripts > "%job%\scripts.txt" || goto failed
set "kit="
for /f "usebackq delims=" %%f in ("%job%\kit.txt") do set "kit=!kit! %%f"
for /f "usebackq delims=" %%f in ("%job%\scripts.txt") do (
  "%cache%\compiler.exe" --runtime --locations %kit% %%f > "%job%\game.wasm" || goto failed
  echo Compiled %%f
)
"%cache%\local.exe" "%job%\check.oil" %native% tests/check.oil || goto failed
"%seed%" build "%job%\check.oil" -o "%job%\check.exe" || goto failed
"%job%\check.exe" || goto failed
goto done

:audio
"%cache%\local.exe" "%job%\audio.oil" engine/layout.oil examples/beat/layout.oil tools/oil/clock.oil tools/oil/input.oil engine/core.oil engine/synth.oil examples/beat/music.oil tools/audio.oil || goto failed
"%seed%" build "%job%\audio.oil" -o "%job%\audio.exe" || goto failed
if not exist dist\audio mkdir dist\audio
set "clips="
for %%f in (jump land spring stomp hit fall checkpoint finish click note-c note-d note-e note-f note-g note-a note-b high-c clover-run windmill-heights) do set "clips=!clips! %job%\%%f.wav"
"%job%\audio.exe" %clips% || goto failed
move /y "%job%\*.wav" dist\audio\ >nul || goto failed
echo Wrote 19 WAVs to dist\audio
goto done

:install
if defined OIL_SEED (
  copy /y "%OIL_SEED%" "%job%\seed.exe" >nul || exit /b 1
) else (
  curl.exe --fail --silent --show-error --location --retry 3 "https://raw.githubusercontent.com/nearbycoder/oil/28e617d3b205e0c1fa292f9c52aae04d29167ec7/oil-windows-x64.exe" -o "%job%\seed.exe" || exit /b 1
)
certutil.exe -hashfile "%job%\seed.exe" SHA256 | findstr.exe /i /c:"14dd9e313037774487196f83102922789add01a49980343ac82d8490e8b34291" >nul
if errorlevel 1 (
  echo Could not verify the OIL 0.4.1 Windows x64 seed. Set OIL_SEED to the matching release executable.
  exit /b 1
)
move /y "%job%\seed.exe" "%seed%" >nul || exit /b 1
exit /b 0

:failed
rmdir /s /q "%job%"
exit /b 1
:done
rmdir /s /q "%job%"
exit /b 0
