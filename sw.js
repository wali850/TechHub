/* sw 20261219-4 */

self.addEventListener('install',e=>{self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))).then(()=>clients.claim()));});
self.addEventListener('fetch',e=>{});
self.addEventListener('push',e=>{
  let d={title:'روغتون',body:''};
  try{d=e.data.json();}catch(_){ if(e.data) d.body=e.data.text(); }
  e.waitUntil(self.registration.showNotification(d.title||'روغتون',{
    body:d.body||'', icon:'icon-192.png', badge:'icon-192.png',
    dir:'rtl', lang:'ps', vibrate:[200,100,200], data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){ if('focus' in c) return c.focus(); }
    return clients.openWindow(url);
  }));
});
