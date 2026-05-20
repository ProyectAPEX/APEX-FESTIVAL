// Helper de cliente para registrar actividad en el audit log
export function logActivity(action: string, detail?: string) {
  if (typeof window === 'undefined') return;
  // Fire-and-forget, no bloquea la UI
  fetch('/api/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, detail }),
  }).catch(() => { /* tolerado offline — el SW lo encola */ });
}
