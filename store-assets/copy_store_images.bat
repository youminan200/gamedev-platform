@echo off
chcp 65001 > nul
cd /d "E:\gamedev-platform\store-assets"
powershell -NoProfile -ExecutionPolicy Bypass -File "E:\gamedev-platform\store-assets\resize_store_images.ps1"
explorer "E:\gamedev-platform\store-assets"
pause
