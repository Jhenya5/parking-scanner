// Turns any Google Sheets link (edit/share/csv) into the CSV link the app can read.
export function toDataUrl(input) {
  const url = String(input ?? '').trim();
  const id = url.match(/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)?.[1];
  if (!id) return url;
  const gid = url.match(/[#?&]gid=([0-9]+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${gid ? `&gid=${gid}` : ''}`;
}
