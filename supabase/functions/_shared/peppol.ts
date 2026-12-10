export async function maybeSendPeppol(
  ublXml: string,
  endpointId: string | null,
  scheme: string,
): Promise<{ status: 'skipped' | 'sent' | 'failed'; error?: string }> {
  const provider = (Deno.env.get('PEPPOL_PROVIDER') ?? 'none').toLowerCase();
  if (provider === 'none' || !endpointId?.trim()) {
    return { status: 'skipped' };
  }

  const submitUrl = Deno.env.get('PEPPOL_SUBMIT_URL')?.trim();
  const apiKey = Deno.env.get('PEPPOL_API_KEY')?.trim();
  if (!submitUrl || !apiKey) {
    return { status: 'skipped', error: 'PEPPOL_PROVIDER set but PEPPOL_SUBMIT_URL / PEPPOL_API_KEY missing' };
  }

  try {
    const response = await fetch(submitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml',
        Authorization: `Bearer ${apiKey}`,
        'X-Peppol-Scheme': scheme,
        'X-Peppol-Endpoint': endpointId,
      },
      body: ublXml,
    });
    if (!response.ok) {
      const body = await response.text();
      return { status: 'failed', error: `HTTP ${response.status}: ${body.slice(0, 500)}` };
    }
    return { status: 'sent' };
  } catch (err) {
    return { status: 'failed', error: err instanceof Error ? err.message : String(err) };
  }
}