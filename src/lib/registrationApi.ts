import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";
import { authActions } from "../features/auth/auth.store";

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _authRefreshRetried?: boolean;
};

export const registrationApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 120000,
});

// A refresh token is single-use. All simultaneous 401 responses must share
// one refresh request or the backend correctly detects replay and revokes the
// session. The raw axios client avoids recursively invoking this interceptor.
let refreshInFlight: Promise<void> | null = null;

const isAuthEndpoint = (url = "") =>
  ["/auth/login", "/auth/refresh", "/auth/logout"].some((path) =>
    url.includes(path),
  );

registrationApi.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !request ||
      request._authRefreshRetried ||
      isAuthEndpoint(request.url)
    ) {
      return Promise.reject(error);
    }

    request._authRefreshRetried = true;

    if (!refreshInFlight) {
      refreshInFlight = axios
        .post(
          "/auth/refresh",
          {},
          {
            baseURL: registrationApi.defaults.baseURL,
            withCredentials: true,
            timeout: registrationApi.defaults.timeout,
          },
        )
        .then(() => undefined)
        .catch((refreshError: unknown) => {
          authActions.logout();
          throw refreshError;
        })
        .finally(() => {
          refreshInFlight = null;
        });
    }

    try {
      await refreshInFlight;
      return registrationApi(request);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

console.log(
  "[Registration API] Environment variable:",
  import.meta.env.VITE_API_URL,
);
console.log(
  "[Registration API] Axios base URL:",
  registrationApi.defaults.baseURL,
);
