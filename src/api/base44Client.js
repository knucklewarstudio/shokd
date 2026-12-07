import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

// The GitHub Pages preview is an external frontend, so it must initialize
// the real Base44 SDK rather than relying on Base44's injected app runtime.
const clientOptions = {
  appId: appParams.appId,
  // OAuth navigation uses appBaseUrl (separate from the SDK's API serverUrl).
  // GitHub Pages is only the frontend host; Base44 must receive the auth request.
  appBaseUrl: appParams.appBaseUrl || 'https://shokd.base44.app',
  ...(appParams.token ? { token: appParams.token } : {}),
};

export const db = createClient(clientOptions);
export const base44 = db;
export default db;
