const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('tierra-thumbnail-studio', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('studio');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function loadStudio(key = 'workspace') {
  const db = await database;
  return new Promise((resolve, reject) => {
    const request = db.transaction('studio').objectStore('studio').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveStudio(studio, key = 'workspace') {
  const db = await database;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('studio', 'readwrite');
    transaction.objectStore('studio').put(studio, key);
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
}
