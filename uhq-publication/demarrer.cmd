@echo off
rem Installe Node et ffmpeg dans le dossier "outils", puis lance le guide. Sans accents : cmd les lit mal.
setlocal
title Agent UHQ IA
cd /d "%~dp0"
set "systeme=%SystemRoot%\System32"

if not exist agent.mjs (
	echo Tu as ouvert ce fichier depuis le zip.
	echo Ferme cette page, fais un clic droit sur le zip, puis "Extraire tout". Ouvre ensuite demarrer dans le nouveau dossier.
	goto fin
)
echo "%~dp0" | "%systeme%\find.exe" /i "\OneDrive" >nul && (
	echo Ce dossier est dans OneDrive, qui copie tout sur internet, y compris ta clef Buffer.
	echo Mets-le ailleurs, par exemple dans C:\Users\ton-nom, puis relance demarrer.
	goto fin
)
if not exist outils mkdir outils || (
	echo Windows m'interdit d'enregistrer dans ce dossier. Mets-le ailleurs, par exemple dans C:\Users\ton-nom, puis relance demarrer.
	goto fin
)

if not exist outils\node.exe (
	echo Installation, une seule fois : 1 sur 2, Node ^(100 Mo^)
	call :prendre node.exe https://nodejs.org/dist/v26.15.1/win-x64/node.exe b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e || goto fin
)
if not exist outils\ffmpeg.exe if not exist outils\ffmpeg.zip (
	echo Installation, une seule fois : 2 sur 2, ffmpeg ^(110 Mo^)
	call :prendre ffmpeg.zip https://github.com/GyanD/codexffmpeg/releases/download/8.1.1/ffmpeg-8.1.1-essentials_build.zip 6f58ce889f59c311410f7d2b18895b33c03456463486f3b1ebc93d97a0f54541 || goto fin
)
if exist outils\ffmpeg.zip (
	"%systeme%\tar.exe" -xf outils\ffmpeg.zip -C outils --strip-components 2 ffmpeg-8.1.1-essentials_build/bin/ffmpeg.exe ffmpeg-8.1.1-essentials_build/bin/ffprobe.exe || goto fin
	del outils\ffmpeg.zip
)

if "%~1"=="" (outils\node.exe --use-system-ca guide.mjs) else outils\node.exe --use-system-ca agent.mjs %1

:fin
echo.
pause
exit /b

rem Nom, adresse, empreinte. Le fichier sert seulement si son empreinte est la bonne.
:prendre
"%systeme%\curl.exe" -fL --retry 3 --progress-bar -o "outils\%1.tmp" %2 || (
	echo Je n'arrive pas au bout. Regarde ta connexion internet, puis relance demarrer.
	exit /b 1
)
"%systeme%\certutil.exe" -hashfile "outils\%1.tmp" SHA256 | "%systeme%\find.exe" /i "%3" >nul || (
	echo Le fichier %1 n'est pas celui que j'attends. Je ne l'utilise pas. Relance demarrer.
	exit /b 1
)
move /y "outils\%1.tmp" "outils\%1" >nul
exit /b
