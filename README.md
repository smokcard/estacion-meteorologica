1. Requisitos previos en el sistema
Node.js (versión LTS recomendada) y npm.

Android Studio (con Android SDK y emulador o dispositivo físico con depuración USB) si vas a compilar/probar el APK con Capacitor.

Visual Studio Code con extensiones útiles: ES7+ React/Redux/React-Native snippets, Tailwind CSS IntelliSense (si usas Tailwind) y Capacitor / Prettier.

2. Crear el proyecto y configurar Capacitor

3. Reglas en Firebase Realtime Database (para que funcione sin bloqueos)En la consola de Firebase $\rightarrow$ Realtime Database $\rightarrow$ Reglas, asegúrate de tener lectura/escritura habilitada durante tus pruebas:

4. Estructura de archivos en src/
Organiza tu carpeta src/ de forma limpia:
src/
├── App.jsx
├── main.jsx
└── index.css

5. Código completo en src/App.jsx
Este código lee en tiempo real /estacion/sensores (temperatura, humedad, luz, uptime_ms) y /estacion/control (alerta_manual, silenciar_buzzer, mensaje_oled) mediante la REST API de Firebase Realtime Database (sin necesidad de SDK pesado adicional), y permite:

Ver Temperatura (°C), Humedad (%) y Luz (%).

Activar/desactivar Alerta manual (alerta_manual).

Alternar Silenciar buzzer (silenciar_buzzer).

Enviar o limpiar el Mensaje OLED (mensaje_oled).

6. Comandos para probar en navegador y compilar para Android

En navegador (desarrollo):

Bash
npm run dev

Compilar web y sincronizar con Capacitor Android:

Bash
npm run build
npx cap sync android

Abrir en Android Studio para generar APK o correr en dispositivo:

Bash
npx cap open android
