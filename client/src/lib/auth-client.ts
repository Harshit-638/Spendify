import { createAuthClient } from "better-auth/react";
import { getApiBaseUrl } from "./api";

const apiOrigin = getApiBaseUrl();

export const authClient = createAuthClient({
  baseURL:
    apiOrigin ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:5173"),
  fetchOptions: {
    credentials: "include",
  },
});

export const { useSession, signIn, signUp, signOut } = authClient;
