// Optional field speed (p75, phone) from the Chrome UX Report API.

export async function cruxFor(origin, key, fetchImpl = fetch) {
  try {
    const res = await fetchImpl('https://chromeuxreport.googleapis.com/v1/records:queryRecord', {
      method: 'POST',
      // The key goes in a header so it never appears in a URL.
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ origin, formFactor: 'PHONE' }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) return { crux: 'no-data' };
    if (!res.ok) return { crux: `error-${res.status}` };
    const metrics = (await res.json()).record?.metrics ?? {};
    const p75 = (name) => metrics[name]?.percentiles?.p75 ?? '';
    return {
      crux: 'ok',
      lcpMs: p75('largest_contentful_paint'),
      inpMs: p75('interaction_to_next_paint'),
      cls: p75('cumulative_layout_shift'),
    };
  } catch {
    return { crux: 'error' };
  }
}
