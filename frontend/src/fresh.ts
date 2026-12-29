const script = (html: string) => html.match(/assets\/index-[\w-]+\.js/)?.[0];

/** Load the page again when a newer version has been put up; the seat in the room is kept. */
export async function freshen() {
  const mine = script(document.documentElement.innerHTML);
  if (!mine) return; // the development server
  try {
    const r = await fetch("/", { cache: "no-store" });
    const theirs = r.ok ? script(await r.text()) : undefined;
    if (theirs && theirs !== mine) location.reload();
  } catch {
    // Offline for now; the next connection asks again.
  }
}
