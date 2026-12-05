/**
 * Cross-component pending signal for catalog filter/sort navigations.
 * Server components can't hold state, so filter controls dispatch a window
 * event and the grid overlay (a client component) listens for it.
 */
const EVENT = "verna:catalog-pending";

function dispatch(pending: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<boolean>(EVENT, { detail: pending }));
}

/** Wrap a navigation so the grid shows a loading overlay instead of freezing. */
export async function runCatalogNav(fn: () => unknown): Promise<void> {
  dispatch(true);
  try {
    await fn();
  } finally {
    dispatch(false);
  }
}
