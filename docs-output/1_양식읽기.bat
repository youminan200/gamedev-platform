@echo off
chcp 65001 > nul
powershell -NoProfile -ExecutionPolicy Bypass -File "E:\gamedev-platform\docs-output\extract_templates.ps1"
echo.
echo ✅ 3개 양식 분석 완료! 채팅창에 "완료"라고 말씀해 주세요.
pause

