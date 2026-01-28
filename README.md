# Sumsub KYC Demo

Este proyecto es una Prueba de Concepto (POC) para la integración de Sumsub KYC (Know Your Customer) utilizando una arquitectura cliente-servidor.

## Estructura del Proyecto

*   **client**: Aplicación React (Frontend) que utiliza el WebSDK de Sumsub.
*   **server**: Servidor Node.js/Express (Backend) que maneja la autenticación, generación de tokens y webhooks de Sumsub.

## Requisitos

*   Node.js (v20 o superior recomendado - Desarrollado con v22.19.0)
*   npm
*   Cuenta de desarrollador en Sumsub
*   ngrok (para exponer el servidor local a los webhooks de Sumsub)

## Instalación

Instala las dependencias para ambos proyectos (cliente y servidor):

```bash
# Instalar dependencias del servidor
cd server
npm install

# Instalar dependencias del cliente
cd ../client
npm install
```

## Configuración del Entorno

### Backend (.env)

Crea un archivo `.env` en la carpeta `server/` con las siguientes variables de entorno (obtenidas de tu dashboard de Sumsub):

```env
PORT=3000
SUMSUB_APP_TOKEN=tu_app_token_sumsub
SUMSUB_SECRET_KEY=tu_secret_key_sumsub
SUMSUB_LEVEL_NAME=basic-kyc-level
```

### Frontend

El cliente está configurado para apuntar a `http://localhost:3000` por defecto. Si cambias el puerto del servidor, asegúrate de actualizar las llamadas API en el cliente.

## Ejecución

Necesitarás abrir **tres terminales** diferentes para ejecutar todo el entorno:

1.  **Servidor (Backend)**:
    ```bash
    cd server
    npm run dev
    ```
    El servidor correrá en `http://localhost:3000`.

2.  **Cliente (Frontend)**:
    ```bash
    cd client
    npm run dev
    ```
    El cliente correrá en `http://localhost:5173` (o el puerto que indique Vite).

3.  **Túnel Ngrok (Webhooks)**:
    ```bash
    ngrok http 3000
    ```
    Esto generará una URL pública (ej. `https://a1b2-c3d4.ngrok-free.app`) que redirige a tu servidor local.

## Configuración del Webhook de Sumsub

Para que el servidor reciba notificaciones (como `applicantReviewed`) y descargue automáticamente las imágenes, debes configurar el webhook en Sumsub:

1.  Corre el comando de **ngrok** mencionado arriba y copia la URL HTTPS generada (ej. `https://tu-url-ngrok.ngrok-free.app`).
2.  Ve al [Dashboard de Sumsub](https://idis.sumsub.com/).
3.  Navega a **API Clients** o **Developer Space** -> **Webhooks**.
4.  Agrega un nuevo Webhook:
    *   **Endpoint URL**: Pega tu URL de ngrok seguida de `/api/kyc/webhook`.
        *   Ejemplo: `https://tu-url-ngrok.ngrok-free.app/api/kyc/webhook`
    *   **Events**: Selecciona los eventos que deseas escuchar (ej. `applicantReviewed`, `applicantPending`, `applicantCreated`).
5.  Guarda la configuración.

> **Nota**: La URL de ngrok cambia cada vez que reinicias el comando (en la versión gratuita). Asegúrate de actualizar el webhook en Sumsub si reinicias ngrok.
