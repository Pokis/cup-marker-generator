@echo off
title Cup Marker Generator Launcher
echo ==================================================
echo         Launching Cup Marker Generator...
echo ==================================================

:: 1. Open the default web browser to the server URL
echo Opening default web browser to http://localhost:8000 ...
start "" "http://localhost:8000"

:: 2. Run the Node.js static server
echo Starting local web server...
node server.js

pause
