@echo off
REM Windows: 把 MOV 转换为 H.264 MP4。用法：tools\convert.bat C:\path\to\videos
setlocal enabledelayedexpansion
set SRC=%~1
if "%SRC%"=="" set SRC=.
set N=1
if not exist "%~dp0..\videos" mkdir "%~dp0..\videos"
for %%f in ("%SRC%\*.mov" "%SRC%\*.mp4") do (
  set NUM=0!N!
  set NUM=!NUM:~-2!
  ffmpeg -v error -y -i "%%f" -an -vf "scale='if(gt(iw,ih),1280,720)':-2,fps=30" -c:v libx264 -preset veryfast -crf 24 -pix_fmt yuv420p -movflags +faststart "%~dp0..\videos\specimen_!NUM!.mp4"
  echo   { file: 'videos/specimen_!NUM!.mp4', id: 'PL-0!NUM!', name: '%%~nxf', note: '' },
  set /a N+=1
)
