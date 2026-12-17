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


codigo arduino 
'''cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "DHTesp.h"

// 1. Credenciales Wi-Fi
const char* WIFI_SSID = "";
const char* WIFI_PASS = "";

// 2. URL de tu Firebase Realtime Database
const char* FIREBASE_HOST = "";
const char* FIREBASE_AUTH = "";

// 3. Pines de sensores, actuadores y OLED I2C
const int DHT_PIN = 4;
const int LUZ_PIN = 18;     // Sensor de luz en GPIO 18 (como antes)
const int BUZZER_PIN = 19;  // Buzzer activo en fila inferior (D19)
const int OLED_SDA = 21;
const int OLED_SCL = 22;

const bool LUZ_ACTIVA_EN_LOW = true;
const bool BUZZER_ACTIVO_EN_HIGH = true;

// 4. Umbrales y temporización de alerta térmica
const float TEMP_MAX_ALERTA = 35.0; // Alerta desde 35 °C hacia arriba
const float TEMP_MIN_ALERTA = 0.0;  // Alerta desde 0 °C hacia abajo (incluye bajo cero)
const unsigned long DURACION_PULSO_BUZZER_MS = 4000; // Suena 4 segundos
const unsigned long COOLDOWN_ALERTA_MS = 15000;      // Espera 15 s antes de repetir pulso

// 5. Configuración pantalla OLED 128x64 (I2C 0x3C)
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
#define OLED_ADDR 0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
DHTesp dht;

unsigned long ultimoEnvio = 0;
const unsigned long INTERVALO_ENVIO = 3000;

unsigned long finPulsoTempBuzzer = 0;
unsigned long ultimoDisparoTemp = 0;
bool alertaTempActivaPrevia = false;

bool oledDisponible = false;
bool estadoSilenciarBuzzer = false;
bool estadoAlertaManual = false;
bool buzzerSonando = false;
String mensajeOled = "";

String extraerMensajeOled(const String &payload) {
  int claveIdx = payload.indexOf("\"mensaje_oled\"");
  if (claveIdx == -1) return "";

  int dosPuntos = payload.indexOf(':', claveIdx);
  if (dosPuntos == -1) return "";

  int inicioComilla = payload.indexOf('"', dosPuntos + 1);
  if (inicioComilla == -1) return "";

  String resultado = "";
  for (int i = inicioComilla + 1; i < (int)payload.length(); i++) {
    char c = payload[i];
    if (c == '\\' && i + 1 < (int)payload.length()) {
      i++;
      resultado += payload[i];
    } else if (c == '"') {
      break;
    } else {
      resultado += c;
    }
  }
  return resultado;
}

void actualizarOLED(float temperatura, float humedad, int luzPct, const char* estadoMsg) {
  if (!oledDisponible) return;

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);

  if (mensajeOled.length() > 0) {
    display.setCursor(0, 0);
    display.println("MENSAJE APP:");
    display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

    display.setTextSize(2);
    display.setCursor(0, 16);
    display.println(mensajeOled.substring(0, 20));
  } else {
    display.setCursor(0, 0);
    display.println("ESTACION METEOROLOGICA");
    display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

    display.setCursor(0, 15);
    if (isnan(temperatura) || isnan(humedad)) {
      display.println("Temp: --.- C");
      display.setCursor(0, 26);
      display.println("Hum:  --.- %");
    } else {
      display.printf("Temp: %.1f C\n", temperatura);
      display.setCursor(0, 26);
      display.printf("Hum:  %.1f %%\n", humedad);
    }

    display.setCursor(0, 37);
    display.printf("Luz:  %d %%\n", luzPct);
  }

  display.drawLine(0, 48, 127, 48, SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 52);
  display.printf("Buz:%s | %s",
                 buzzerSonando ? "ON " : "OFF",
                 estadoSilenciarBuzzer ? "SIL" : estadoMsg);

  display.display();
}

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Conectando a Wi-Fi");
  actualizarOLED(NAN, NAN, 0, "WiFi...");
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  int intentos = 0;
  while (WiFi.status() != WL_CONNECTED && intentos < 30) {
    delay(500);
    Serial.print(".");
    intentos++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWi-Fi conectado!");
    Serial.print("IP local: ");
    Serial.println(WiFi.localIP());
    actualizarOLED(NAN, NAN, 0, "WiFi OK");
  } else {
    Serial.println("\nNo se pudo conectar al Wi-Fi.");
    actualizarOLED(NAN, NAN, 0, "No WiFi");
  }
}

bool leerDHT11ConReintentos(TempAndHumidity &datos, int maxReintentos = 3) {
  unsigned long esperaMinima = dht.getMinimumSamplingPeriod();
  if (esperaMinima < 1500) esperaMinima = 1500;

  for (int i = 0; i < maxReintentos; i++) {
    datos = dht.getTempAndHumidity();
    if (dht.getStatus() == 0 && !isnan(datos.temperature) && !isnan(datos.humidity)) {
      return true;
    }
    if (i < maxReintentos - 1) {
      delay(esperaMinima);
    }
  }
  return false;
}

int leerLuzPorcentaje() {
  int estado = digitalRead(LUZ_PIN);
  bool hayLuz = LUZ_ACTIVA_EN_LOW ? (estado == LOW) : (estado == HIGH);
  return hayLuz ? 100 : 0;
}

void setBuzzerEncendido(bool encender) {
  buzzerSonando = encender;
  int nivel;
  if (encender) {
    nivel = BUZZER_ACTIVO_EN_HIGH ? HIGH : LOW;
  } else {
    nivel = BUZZER_ACTIVO_EN_HIGH ? LOW : HIGH;
  }
  digitalWrite(BUZZER_PIN, nivel);
}

void evaluarAlertaTemperatura(float temperatura, unsigned long ahora) {
  if (isnan(temperatura)) {
    alertaTempActivaPrevia = false;
    return;
  }

  bool fueraDeRango = (temperatura >= TEMP_MAX_ALERTA) || (temperatura <= TEMP_MIN_ALERTA);

  if (fueraDeRango) {
    if (!alertaTempActivaPrevia || (ahora - ultimoDisparoTemp >= COOLDOWN_ALERTA_MS)) {
      finPulsoTempBuzzer = ahora + DURACION_PULSO_BUZZER_MS;
      ultimoDisparoTemp = ahora;
      Serial.printf("Alerta termica (%.1f C): pulso de %lu ms\n",
                    temperatura, DURACION_PULSO_BUZZER_MS);
    }
    alertaTempActivaPrevia = true;
  } else {
    alertaTempActivaPrevia = false;
    finPulsoTempBuzzer = 0;
  }
}

void actualizarSalidaBuzzer(unsigned long ahora) {
  bool pulsoTempVigente = (finPulsoTempBuzzer > 0) && ((long)(finPulsoTempBuzzer - ahora) > 0);
  if (!pulsoTempVigente && finPulsoTempBuzzer != 0) {
    finPulsoTempBuzzer = 0;
  }

  bool debeSonar = (estadoAlertaManual || pulsoTempVigente) && !estadoSilenciarBuzzer;
  setBuzzerEncendido(debeSonar);
}

void enviarAFirebase(float temperatura, float humedad, int luz) {
  if (WiFi.status() != WL_CONNECTED) {
    conectarWiFi();
    if (WiFi.status() != WL_CONNECTED) return;
  }

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  String url = String(FIREBASE_HOST) + "/estacion/sensores.json";
  if (strlen(FIREBASE_AUTH) > 0) {
    url += "?auth=" + String(FIREBASE_AUTH);
  }

  String jsonPayload = "{";
  jsonPayload += "\"temperatura\":" + String(temperatura, 1) + ",";
  jsonPayload += "\"humedad\":" + String(humedad, 1) + ",";
  jsonPayload += "\"luz\":" + String(luz) + ",";
  jsonPayload += "\"uptime_ms\":" + String(millis());
  jsonPayload += "}";

  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");

  int httpCode = http.PATCH(jsonPayload);

  if (httpCode > 0) {
    Serial.printf("Firebase OK (%d) -> %s\n", httpCode, jsonPayload.c_str());
  } else {
    Serial.printf("Error enviando a Firebase: %s\n", http.errorToString(httpCode).c_str());
  }

  http.end();
}

void consultarControlFirebase() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  String url = String(FIREBASE_HOST) + "/estacion/control.json";
  if (strlen(FIREBASE_AUTH) > 0) {
    url += "?auth=" + String(FIREBASE_AUTH);
  }

  http.begin(client, url);
  int httpCode = http.GET();

  if (httpCode == 200) {
    String payload = http.getString();
    estadoSilenciarBuzzer = (payload.indexOf("\"silenciar_buzzer\":true") != -1);
    estadoAlertaManual = (payload.indexOf("\"alerta_manual\":true") != -1);
    mensajeOled = extraerMensajeOled(payload);

    Serial.printf("Control -> alerta_manual: %s | silenciar_buzzer: %s | mensaje_oled: \"%s\"\n",
                  estadoAlertaManual ? "true" : "false",
                  estadoSilenciarBuzzer ? "true" : "false",
                  mensajeOled.c_str());
  } else if (httpCode > 0) {
    Serial.printf("Aviso leyendo control (%d)\n", httpCode);
  } else {
    Serial.printf("Error leyendo control: %s\n", http.errorToString(httpCode).c_str());
  }

  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(500);

  pinMode(LUZ_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  setBuzzerEncendido(false);

  Wire.begin(OLED_SDA, OLED_SCL);
  if (display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    oledDisponible = true;
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(0, 10);
    display.println("Iniciando estacion...");
    display.display();
    Serial.println("OLED inicializada en GPIO 21 (SDA) y GPIO 22 (SCL)");
  } else {
    oledDisponible = false;
    Serial.println("No se detecto OLED en 0x3C (revisa SDA/SCL y contactos)");
  }

  dht.setup(DHT_PIN, DHTesp::DHT11);
  Serial.println("DHT11 en GPIO 4 | Luz en GPIO 18 | Buzzer en GPIO 19");

  conectarWiFi();
}

void loop() {
  unsigned long ahora = millis();
  actualizarSalidaBuzzer(ahora);

  if (ahora - ultimoEnvio >= INTERVALO_ENVIO) {
    ultimoEnvio = ahora;

    int luzPct = leerLuzPorcentaje();
    TempAndHumidity datos;

    if (!leerDHT11ConReintentos(datos)) {
      Serial.print("Error leyendo DHT11: ");
      Serial.println(dht.getStatusString());
      consultarControlFirebase();
      actualizarSalidaBuzzer(millis());
      actualizarOLED(NAN, NAN, luzPct, estadoAlertaManual ? "ALERTA" : "DHT ERR");
      return;
    }

    Serial.printf("Temp: %.1f °C | Humedad: %.1f %% | Luz: %d %%\n",
                  datos.temperature, datos.humidity, luzPct);

    enviarAFirebase(datos.temperature, datos.humidity, luzPct);
    consultarControlFirebase();
    evaluarAlertaTemperatura(datos.temperature, millis());
    actualizarSalidaBuzzer(millis());

    bool tempCritica = (datos.temperature >= TEMP_MAX_ALERTA) || (datos.temperature <= TEMP_MIN_ALERTA);
    const char* etiquetaEstado = (estadoAlertaManual || tempCritica) ? "ALERTA" : "OK";
    actualizarOLED(datos.temperature, datos.humidity, luzPct, etiquetaEstado);
  }
}
'''
