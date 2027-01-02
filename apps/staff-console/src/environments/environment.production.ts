// Deployed under https://newgenworks.in/vaidya/ behind the shared nginx reverse proxy: the SPA is
// built with baseHref /vaidya/ and calls the same-origin API through /vaidya/api (nginx strips the
// /vaidya prefix and forwards to hospital-api:3000/api/).
export const environment = {
  production: true,
  apiBaseUrl: '/vaidya/api',
  // Placeholder, same caveat as apiBaseUrl above — no real tenant-resolution mechanism exists yet.
  tenantId: 'demo',
};
