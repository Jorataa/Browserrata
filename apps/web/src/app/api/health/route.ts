import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL || null;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || null;

  let backendHealth: any = null;
  let backendReachable = false;
  let probeError: string | null = null;

  // Probe backend if a non-localhost API URL is configured
  if (apiUrl && !apiUrl.includes('localhost') && !apiUrl.includes('127.0.0.1')) {
    try {
      const probeRes = await fetch(`${apiUrl.replace(/\/+$/, '')}/health`, {
        signal: AbortSignal.timeout(3000),
      });
      if (probeRes.ok) {
        backendHealth = await probeRes.json();
        backendReachable = true;
      } else {
        probeError = `HTTP ${probeRes.status}: ${probeRes.statusText}`;
      }
    } catch (err: any) {
      probeError = err?.message || 'Connection failed';
    }
  }

  return NextResponse.json({
    status: 'ok',
    service: 'browserrata-web',
    timestamp: new Date().toISOString(),
    environment: {
      isVercel: Boolean(process.env.VERCEL),
      nodeEnv: process.env.NODE_ENV || 'production',
      hasConfiguredWsUrl: Boolean(wsUrl),
      hasConfiguredApiUrl: Boolean(apiUrl),
    },
    backend: {
      configuredApiUrl: apiUrl ? (apiUrl.includes('localhost') ? 'localhost' : apiUrl) : null,
      configuredWsUrl: wsUrl ? (wsUrl.includes('localhost') ? 'localhost' : wsUrl) : null,
      reachable: backendReachable,
      probeError,
      health: backendHealth,
    },
  });
}
