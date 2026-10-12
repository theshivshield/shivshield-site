// Minimal stand-in for Astro's content API so library code can be unit tested.
export async function getCollection() {
  return [];
}
export async function render() {
  return { Content: null, headings: [] };
}
