export type Database = { name: string; stores: readonly string[] };

async function openExistingDatabase(name: string): Promise<IDBDatabase | undefined> {
  if (typeof indexedDB === "undefined") return Promise.resolve(undefined);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let missing = false;
    let blocked = false;
    request.onupgradeneeded = () => {
      // Opening a missing database would create it. Roll that transaction back.
      missing = true;
      request.transaction?.abort();
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("IndexedDB access blocked"));
    };
    request.onerror = () => {
      if (missing) resolve(undefined);
      else reject(request.error);
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

export async function accessDatabase(
  database: Database,
  mode: "count" | "clear"
): Promise<boolean> {
  const connection = await openExistingDatabase(database.name);
  if (!connection) return false;

  try {
    const stores = database.stores.filter((name) =>
      connection.objectStoreNames.contains(name)
    );
    if (stores.length === 0) return false;

    return await new Promise<boolean>((resolve, reject) => {
      const transaction = connection.transaction(
        stores,
        mode === "clear" ? "readwrite" : "readonly"
      );
      let hasRecords = false;

      transaction.oncomplete = () => resolve(hasRecords);
      transaction.onabort = () => reject(transaction.error);
      for (const name of stores) {
        const store = transaction.objectStore(name);
        if (mode === "clear") {
          store.clear();
        } else {
          const request = store.count();
          request.onsuccess = () => {
            hasRecords ||= request.result > 0;
          };
        }
      }
    });
  } finally {
    connection.close();
  }
}

export type RecordLocation = {
  database: string;
  store: string;
  key: IDBValidKey;
  revisioned?: boolean;
};

async function withObjectStore<T>(
  { database, store }: Omit<RecordLocation, "key">,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, setResult: (result: T) => void) => void
): Promise<T | undefined> {
  const connection = await openExistingDatabase(database);
  if (!connection) return undefined;

  try {
    if (!connection.objectStoreNames.contains(store)) return undefined;
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = connection.transaction(store, mode);
      let result: T | undefined;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("IndexedDB transaction aborted"));

      const setResult = (value: T) => {
        result = value;
      };
      operation(transaction.objectStore(store), setResult);
    });
  } finally {
    connection.close();
  }
}

export function readRecord(location: RecordLocation): Promise<unknown> {
  return withObjectStore(location, "readonly", (store, setResult) => {
    const request = store.get(location.key);
    request.onsuccess = () => setResult(request.result);
  });
}

export function updateRecord(
  location: RecordLocation,
  update: (value: unknown) => unknown
) {
  return withObjectStore<Error>(location, "readwrite", (store, setResult) => {
    const request = store.get(location.key);
    request.onsuccess = () => {
      try {
        const next = update(request.result);
        if (next !== request.result) store.put(next, location.key);
      } catch (error) {
        setResult(error instanceof Error ? error : new Error("Record update failed"));
      }
    };
  }).then((error) => {
    if (error) throw error;
  });
}

export function readStoreItems(
  location: Omit<RecordLocation, "key">
): Promise<unknown[] | undefined> {
  return withObjectStore(location, "readonly", (store, setResult) => {
    const request = store.getAll();
    request.onsuccess = () => setResult(request.result);
  });
}

export async function deleteStoreItems(
  database: string,
  selected: ReadonlyMap<string, readonly string[]>
) {
  const connection = await openExistingDatabase(database);
  if (!connection) return;

  try {
    const stores = [...selected.keys()].filter((name) =>
      connection.objectStoreNames.contains(name)
    );
    if (stores.length === 0) return;

    await new Promise<void>((resolve, reject) => {
      const transaction = connection.transaction(stores, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
      for (const name of stores) {
        const store = transaction.objectStore(name);
        for (const id of selected.get(name) ?? []) store.delete(id);
      }
    });
  } finally {
    connection.close();
  }
}
