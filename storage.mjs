export const STORAGE_KEY = 'rupee-desk-v1';

// The expected value is the exact snapshot this change was based on, even if
// it was missing or invalid. Never replace a newer value with stale data.
export async function saveSnapshot(storage, locks, expected, next) {
  const write = () => {
    if (storage.getItem(STORAGE_KEY) !== expected) return 'changed';
    storage.setItem(STORAGE_KEY, next);
    return 'saved';
  };
  // A single same-origin lock covers both the comparison and the write.
  // Browsers without Web Locks can still detect changes already in storage.
  return locks
    ? locks.request(STORAGE_KEY, { ifAvailable: true }, lock => lock ? write() : 'busy')
    : write();
}
