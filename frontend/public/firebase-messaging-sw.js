// Firebase Cloud Messaging Service Worker — TEMPLATE
// This file is committed to git. Credentials are injected at build/dev time.
// The generated output goes to public/firebase-messaging-sw.js (gitignored).

importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

const firebaseConfig = {
    apiKey: 'AIzaSyCd-podebEMmOxVVgvnvaA3df9qvU79M04',
    authDomain: 'refnex-db1f7.firebaseapp.com',
    projectId: 'refnex-db1f7',
    storageBucket: 'refnex-db1f7.firebasestorage.app',
    messagingSenderId: '991698944136',
    appId: '1:991698944136:web:27b10201da87ae84ab1f3d',
    measurementId: 'G-B1NCXLV20K',
};

try {
    firebase.initializeApp(firebaseConfig);
} catch (error) {
    console.warn('[SW] Firebase init failed:', error.message);
}

let messaging;
try {
    messaging = firebase.messaging();
} catch (error) {
    console.warn('[SW] Firebase messaging unavailable:', error.message);
}

if (messaging) {
    messaging.onBackgroundMessage((payload) => {
        const notificationTitle = payload.notification?.title || 'RefNex Notification';
        const notificationOptions = {
            body: payload.notification?.body || '',
            icon: payload.notification?.icon || '/favicon.ico',
            badge: '/favicon.ico',
            data: payload.data || {},
            requireInteraction: false,
        };
        self.registration.showNotification(notificationTitle, notificationOptions);
    });
}

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data?.link || '/';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if ('focus' in client) {
                    client.focus();
                    if ('navigate' in client) client.navigate(urlToOpen);
                    return;
                }
            }
            if (clients.openWindow) return clients.openWindow(urlToOpen);
        })
    );
});
