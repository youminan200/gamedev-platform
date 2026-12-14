@echo off
chcp 65001 > nul
cd /d "E:\gamedev-platform"

set "KEY_PASS=devground2026"
set "KEY_ALIAS=devground"

where keytool >nul 2>&1
if not errorlevel 1 (
  echo [Using keytool] Creating devground-upload.jks ...
  if exist devground-upload.jks del /f /q devground-upload.jks
  keytool -genkeypair -v -storetype PKCS12 -keystore "E:\gamedev-platform\devground-upload.jks" -alias %KEY_ALIAS% -keyalg RSA -keysize 2048 -validity 10000 -storepass %KEY_PASS% -keypass %KEY_PASS% -dname "CN=DevGround, OU=Dev, O=DevGround, L=Seoul, S=Seoul, C=KR"
  echo.
  echo ============================================================
  echo   DONE! File created: E:\gamedev-platform\devground-upload.jks
  echo   - Android keystore password : %KEY_PASS%
  echo   - Android key alias         : %KEY_ALIAS%
  echo   - Android key password      : %KEY_PASS%
  echo ============================================================
  pause
  exit /b 0
)

set "OPENSSL=C:\Users\youmi\AppData\Local\GitHubDesktop\app-3.6.5\resources\app\git\usr\bin\openssl.exe"
if not exist "%OPENSSL%" set "OPENSSL=openssl"

echo [Using OpenSSL] Creating devground-upload.p12 ...
"%OPENSSL%" req -x509 -newkey rsa:2048 -keyout temp_key.pem -out temp_cert.pem -days 10000 -nodes -subj "/CN=DevGround/O=DevGround/C=KR"
"%OPENSSL%" pkcs12 -export -out "E:\gamedev-platform\devground-upload.p12" -inkey temp_key.pem -in temp_cert.pem -name %KEY_ALIAS% -passout pass:%KEY_PASS%
if exist temp_key.pem del /f /q temp_key.pem
if exist temp_cert.pem del /f /q temp_cert.pem

echo.
echo ============================================================
echo   DONE! File created: E:\gamedev-platform\devground-upload.p12
echo   - Android keystore password : %KEY_PASS%
echo   - Android key alias         : %KEY_ALIAS%
echo   - Android key password      : %KEY_PASS%
echo ============================================================
pause

