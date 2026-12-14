@echo off
chcp 65001 > nul
title DevGround - Play Store / App Store Release Manager
cd /d "E:\gamedev-platform\expo-client"

where eas >nul 2>&1
if errorlevel 1 (
  echo [First-time setup] Installing eas-cli globally...
  call npm install -g eas-cli
  if errorlevel 1 (
    echo Failed to install eas-cli. Please check Node.js / internet connection.
    pause
    exit /b 1
  )
)

:MENU
cls
echo ============================================================
echo   DevGround Store Release Manager (Windows EAS Cloud Build)
echo   - Android: Google Play Store (.aab)
echo   - iOS: Apple App Store (.ipa, no Mac required)
echo ============================================================
echo.
echo   [0] Expo Login Check / Login (First time required)
echo   [1] Android Play Store Build (.aab)
echo   [2] iOS App Store Build (.ipa - Cloud)
echo   [3] Android + iOS Build All
echo   [4] Android Test APK Build (Direct phone install)
echo   [5] Google Play Store Auto Submit (eas submit -p android)
echo   [6] Apple App Store Auto Submit (eas submit -p ios)
echo   [Q] Quit
echo.
set "CHOICE="
set /p "CHOICE=Enter number and press Enter: "

if /i "%CHOICE%"=="0" goto LOGIN
if /i "%CHOICE%"=="1" goto BUILD_ANDROID
if /i "%CHOICE%"=="2" goto BUILD_IOS
if /i "%CHOICE%"=="3" goto BUILD_ALL
if /i "%CHOICE%"=="4" goto BUILD_APK
if /i "%CHOICE%"=="5" goto SUBMIT_ANDROID
if /i "%CHOICE%"=="6" goto SUBMIT_IOS
if /i "%CHOICE%"=="Q" exit /b 0
goto MENU

:LOGIN
echo.
echo [Checking Expo / EAS login...]
call eas whoami
if errorlevel 1 (
  echo Logging into Expo account...
  call eas login
)
pause
goto MENU

:BUILD_ANDROID
echo.
echo [Starting Android Google Play .aab cloud build...]
call eas build --platform android --profile production
pause
goto MENU

:BUILD_IOS
echo.
echo [Starting iOS Apple App Store .ipa cloud build...]
echo * You may be asked to sign in with your Apple Developer ID.
call eas build --platform ios --profile production
pause
goto MENU

:BUILD_ALL
echo.
echo [Starting Android + iOS cloud build...]
call eas build --platform all --profile production
pause
goto MENU

:BUILD_APK
echo.
echo [Starting Android test .apk cloud build...]
call eas build --platform android --profile preview
pause
goto MENU

:SUBMIT_ANDROID
echo.
echo [Submitting latest Android .aab to Google Play Console...]
call eas submit --platform android --profile production
pause
goto MENU

:SUBMIT_IOS
echo.
echo [Submitting latest iOS .ipa to Apple App Store Connect...]
call eas submit --platform ios --profile production
pause
goto MENU
