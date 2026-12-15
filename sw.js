
const DB_NAME = 'NotisAppDB';
const STORE_NAME = 'historial';

// INSTALACIÓN DEL SERVICE WORKER
self.addEventListener('install', event => {
    event.waitUntil(self.skipWaiting());
});

// ACTIVACIÓN INMEDIATA
self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});

// GUARDAR NOTIFICACIONES EN EL HISTORIAL
function guardarEnHistorial(titulo, cuerpo) {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = event => {
            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, {
                    keyPath: 'id',
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = event => {

            const db = event.target.result;

            db.onversionchange = () => db.close();

            try {
                const transaction = db.transaction(
                    STORE_NAME,
                    'readwrite'
                );

                transaction.oncomplete = () => {
                    db.close();
                    resolve();
                };

                transaction.onabort = () => {
                    db.close();
                    reject(transaction.error);
                };

                transaction.objectStore(STORE_NAME).add({
                    title: titulo,
                    body: cuerpo,
                    fecha: new Date().toLocaleString()
                });

            } catch (error) {
                db.close();
                reject(error);
            }
        };

        request.onerror = () => reject(request.error);
    });
}

// RECIBIR NOTIFICACIONES PUSH
self.addEventListener('push', event => {

    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch (_) {
        data = {
            body: event.data ? event.data.text() : ''
        };
    }

    data = data || {};

    const title = data.title || 'Alerta';
    const body = data.body || 'Nuevo mensaje.';

    const icon = new URL(
        'icono.png',
        self.registration.scope
    ).href;

    event.waitUntil((async () => {

        // MOSTRAR PRIMERO LA NOTIFICACIÓN
        await self.registration.showNotification(
            title,
            {
                body,
                icon,
                badge: icon,
                timestamp: Date.now(),
                data: {
                    url: self.registration.scope
                }
            }
        );

        // GUARDAR EN EL HISTORIAL
        try {
            await guardarEnHistorial(title, body);
        } catch (error) {
            console.error(
                'Error guardando historial:',
                error
            );
        }

    })());
});

// ABRIR LA APLICACIÓN AL TOCAR LA NOTIFICACIÓN
self.addEventListener('notificationclick', event => {

    event.notification.close();

    const url = self.registration.scope;

    event.waitUntil((async () => {

        const ventanas = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        });

        for (const ventana of ventanas) {

            if (
                ventana.url.startsWith(url) &&
                'focus' in ventana
            ) {
                return ventana.focus();
            }
        }

        return self.clients.openWindow(url);

    })());
});
