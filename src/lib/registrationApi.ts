import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";
import { authActions } from "../features/auth/auth.store";

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _kpxAuthRetry?: boolean;
};

export const registrationApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 120000,
});

// A single refresh request services concurrent 401 responses. The backend
// atomically consumes the refresh token, so parallel refresh calls must never
// be sent from this client.
let refreshInFlight: Promise<void> | null = null;

registrationApi.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableRequestConfig | undefined;
    const requestUrl = config?.url ?? "";
    const isAuthEndpoint =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/refresh") ||
      requestUrl.includes("/auth/logout");

    if (
      !config ||
      error.response?.status !== 401 ||
      config._kpxAuthRetry ||
      isAuthEndpoint
    ) {
      return Promise.reject(error);
    }

    config._kpxAuthRetry = true;

    try {
      if (!refreshInFlight) {
        refreshInFlight = registrationApi
          .post("/auth/refresh")
          .then(() => undefined)
          .finally(() => {
            refreshInFlight = null;
          });
      }

      await refreshInFlight;
      return registrationApi.request(config);
    } catch {
      authActions.logout();
      return Promise.reject(error);
    }
  },
);
