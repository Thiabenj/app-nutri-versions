@echo off
title Publicando NutriTrack Pro...
color 0A

echo ========================================================
echo      PUBLICADOR AUTOMATICO DE APP NUTRICION
echo ========================================================
echo.
echo [IMPORTANTE] Antes de seguir:
echo 1. Cambiaste el numero de "version" en package.json?
echo.
echo Version actual detectada:
type package.json | findstr "version"
echo.
pause

echo.
echo --- Paso 1: Verificando repositorio... ---
git remote -v
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] No hay un repositorio Git configurado.
    pause
    exit /b 1
)

echo.
echo --- Paso 2: Guardando cambios en Git... ---
git add .

set /p msg="Mensaje para el commit: "
if "%msg%"=="" set msg=Actualizacion automatica

git commit -m "%msg%"

echo.
echo Subiendo cambios a GitHub...
git push origin master

if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Fallo al subir a GitHub.
    pause
    exit /b %errorlevel%
)

echo.
echo --- Paso 3: Construyendo instalador... ---
echo Esto puede tardar varios minutos...
echo.

call npm run deploy

if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Fallo la construccion.
    pause
    exit /b %errorlevel%
)

color 0A
echo.
echo ========================================================
echo      EXITO! NUEVA VERSION PUBLICADA
echo ========================================================
echo.
echo Release: https://github.com/Thiabenj/nutri-versions/releases
echo.
pause