export function historyForPath(path: string) {
  return {
    archives: /^\/dashboard\/(classes|students|reports)(\/|$)/.test(path),
    events: /^\/dashboard\/?$/.test(path) || path.startsWith("/dashboard/terms"),
  };
}

// Concurrent focus/timer requests share a read. A write must see a snapshot
// taken after it committed, even when a background read was already pending.
export function refreshQueue() {
  let active: Promise<void> | undefined;
  let pendingLoad: (() => Promise<void>) | undefined;
  let queued: Promise<void> | undefined;
  function start(load: () => Promise<void>) {
    active = load().finally(() => { active = undefined; });
    return active;
  }
  return (load: () => Promise<void>, afterWrite = false) => {
    if (queued) {
      if (afterWrite) pendingLoad = load;
      return queued;
    }
    if (!active) return start(load);
    if (!afterWrite) return active;
    pendingLoad = load;
    const next = () => {
      queued = undefined;
      return start(pendingLoad!);
    };
    queued = active.then(next, next);
    return queued;
  };
}

export async function saveAndRefresh(
  task: () => Promise<unknown>, refresh: () => Promise<void>,
) {
  await task();
  try {
    await refresh();
    return "refreshed";
  } catch {
    return "saved";
  }
}
