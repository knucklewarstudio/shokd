const isNode = typeof window === 'undefined';

const isClearAccessTokenRequested = () =>
  !isNode && new URLSearchParams(window.location.search).get('clear_access_token') === 'true';

const clearStoredAccessToken = () => {
  if (isNode) return;
  try {
    window.localStorage.removeItem('base44_access_token');
    window.localStorage.removeItem('token');
  } catch (error) {
    console.warn('Unable to clear the stored access token:', error);
  }
};

// Read an access token supplied by the Base44 login redirect, otherwise use
// the token previously stored by the app. This helper must exist before
// getAppParams() calls it during module initialization.
const getAccessToken = () => {
  if (isNode) return null;

  const params = new URLSearchParams(window.location.search);
  const tokenFromUrl = params.get('access_token') || params.get('token');

  if (tokenFromUrl) {
    try {
      window.localStorage.setItem('base44_access_token', tokenFromUrl);
    } catch (error) {
      console.warn('Unable to persist the access token:', error);
    }
    return tokenFromUrl;
  }

  try {
    return window.localStorage.getItem('base44_access_token')
      || window.localStorage.getItem('token');
  } catch (error) {
    console.warn('Unable to read the stored access token:', error);
    return null;
  }
};

const getAppParams = () => {
  if (isClearAccessTokenRequested()) {
    clearStoredAccessToken();
  }

  return {
    appId: import.meta.env.VITE_BASE44_APP_ID,
    token: getAccessToken(),
    functionsVersion: (!isNode && new URLSearchParams(window.location.search).get('functions_version')?.trim()) || import.meta.env.VITE_BASE44_FUNCTIONS_VERSION,
    appBaseUrl: import.meta.env.VITE_BASE44_APP_BASE_URL,
  };
};

export const appParams = {
  ...getAppParams()
};
