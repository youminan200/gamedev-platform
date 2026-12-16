@echo off
chcp 65001 > nul
echo ============================================================
echo   🚀 DevGround (gamedev-platform-expo-client.vercel.app) 배포기
echo ============================================================
cd /d "E:\gamedev-platform"

set GIT_EXE=C:\Users\youmi\AppData\Local\GitHubDesktop\app-3.6.5\resources\app\git\cmd\git.exe
if not exist "%GIT_EXE%" set GIT_EXE=git

echo [0/3] 안드로이드 AAPT2 호환용 PNG 이미지 포맷을 자동 검사·변환합니다...
powershell -NoProfile -ExecutionPolicy Bypass -File "E:\gamedev-platform\fix_pngs.ps1"
if errorlevel 1 (
  echo ❌ PNG 변환에 실패했습니다.
  pause
  exit /b 1
)

echo [1/3] 변경사항을 커밋하고 main 브랜치에 반영합니다...
"%GIT_EXE%" checkout main
"%GIT_EXE%" add -A
"%GIT_EXE%" commit -m "style(ui): polish DevGround v3.0 with UI/UX Pro Max design system (WCAG AA+, 8px grid, 44px touch targets)"

echo [2/3] Expo 웹 빌드 및 SEO 메타 태그를 생성·검증합니다...
cd /d "E:\gamedev-platform\expo-client"
call npx expo export -p web && node inject-seo.js
if errorlevel 1 (
  echo ❌ Expo 웹 빌드에 실패했습니다.
  pause
  exit /b 1
)

echo [3/3] GitHub (youminan200/gamedev-platform) main 브랜치로 푸시하여 Vercel 배포를 시작합니다...
cd /d "E:\gamedev-platform"
"%GIT_EXE%" push origin main

echo.
echo ✅ https://gamedev-platform-expo-client.vercel.app/ 업데이트 배포가 완료되었습니다!
pause

