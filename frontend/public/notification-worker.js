self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || '/', self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const appWindow = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (appWindow) {
        await appWindow.navigate(destination.href);
        await appWindow.focus();
        return;
      }
      await self.clients.openWindow(destination.href);
    })
  );
});
