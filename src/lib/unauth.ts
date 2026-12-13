/** A page that loses its session must go to the sign-in screen, not spin forever. */
export function redirectIfUnauthorized(res: Response): boolean {
  if (res.status === 401) {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.href = `/login?next=${encodeURIComponent(next)}`;
    return true;
  }
  return false;
}
