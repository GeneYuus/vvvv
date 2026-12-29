import { useEffect, useSyncExternalStore } from 'react';

let activeChildModalCount = 0;
const listeners = new Set<() => void>();

function emitModalCountChange(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function getActiveChildModalCount(): number {
  return activeChildModalCount;
}

export function subscribeChildModalCount(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function registerWorkspaceModalOpen(): () => void {
  activeChildModalCount += 1;
  emitModalCountChange();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeChildModalCount = Math.max(0, activeChildModalCount - 1);
    emitModalCountChange();
  };
}

export function resetChildModalCoordinatorForTests(): void {
  activeChildModalCount = 0;
  emitModalCountChange();
}

export function useActiveChildModalCount(): number {
  return useSyncExternalStore(
    subscribeChildModalCount,
    getActiveChildModalCount,
    getActiveChildModalCount
  );
}

export function useRegisterWorkspaceModal(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) return;
    return registerWorkspaceModalOpen();
  }, [isOpen]);
}
