@echo off
chcp 65001 > nul
node "E:\gamedev-platform\docs-output\generate_all_docs.js"
explorer "E:\gamedev-platform\docs-output"
pause

