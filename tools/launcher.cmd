@echo off
setlocal
pushd "%~dp0.."
if not exist out mkdir out
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
"%CSC%" /nologo /target:winexe /codepage:65001 /reference:System.Windows.Forms.dll /out:out\LocalTree.exe tools\LocalTree.cs
if errorlevel 1 exit /b 1
popd
