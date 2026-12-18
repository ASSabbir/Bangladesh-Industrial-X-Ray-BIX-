# Frontend changes (optional, later)

**The current website works with this backend as it is.** Nothing here is required to launch.
These changes switch on the extra protection the backend now offers.

## 1. Silent session renewal + real logout (`src/api/axios.js`, `src/context/AuthContext.jsx`)

Access tokens now last 2 hours. Without this patch an admin is sent to the login page after 2 hours; with it, the session renews quietly for up to 7 days.

`src/api/axios.js`:

```js
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,                    // NEW: lets the httpOnly refresh cookie travel
});

let refreshing = null;                      // NEW: one refresh at a time

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response && error.response.status;

    // NEW: try a silent refresh once before giving up
    if (status === 401 && localStorage.getItem("bix_admin_token") && original && !original._retried && !String(original.url).includes("/auth/")) {
      original._retried = true;
      try {
        refreshing = refreshing || api.post("/auth/refresh").finally(() => { refreshing = null; });
        const { data } = await refreshing;
        localStorage.setItem("bix_admin_token", data.token);
        original.headers.Authorization = `Bearer ${data.token}`;
        return api(original);
      } catch { /* fall through to logout below */ }
    }

    if (status === 401 && localStorage.getItem("bix_admin_token")) {
      localStorage.removeItem("bix_admin_token");
      localStorage.removeItem("bix_admin_info");
      if (window.location.pathname.startsWith("/admin") && window.location.pathname !== "/admin/login") {
        window.location.href = "/admin/login";
      }
    }
    return Promise.reject(error);
  }
);
```

`AuthContext.jsx` logout (signs the admin out on the server and revokes every token):

```js
const logout = () => {
  api.post("/auth/logout").catch(() => {});   // NEW
  localStorage.removeItem("bix_admin_token");
  localStorage.removeItem("bix_admin_info");
  setAdmin(null);
};
```

## 2. Faster Home page

`Home.jsx` downloads every service and equipment item and then shows 6 and 8. Ask for only what is shown:

```js
api.get("/services?limit=6")
api.get("/equipment?limit=8")
```

## 3. Optional spam protection (Cloudflare Turnstile)

1. Create a free Turnstile widget at dash.cloudflare.com, put the **secret** in the backend `.env` as `TURNSTILE_SECRET`.
2. Add the widget to `ContactModal.jsx` and send its token as `captchaToken` with the form.

Until `TURNSTILE_SECRET` is set the backend does not require it.

## 4. When you remove the demo login

Delete the "Continue with Demo Account" button and its hardcoded credentials in `AdminLogin.jsx`, then change the admin password (`npm run admin:create -- --reset-password` after editing `ADMIN_PASSWORD`).
