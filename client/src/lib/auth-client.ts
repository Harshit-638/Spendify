import { createAuthClient } from "better-auth/react";

const apiOrigin = import.meta.env.VITE_API_URL?.trim();

export const authClient = createAuthClient({
  baseURL:
    apiOrigin ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:5173"),
  fetchOptions: {
    credentials: "include",
  },
});

export const { useSession, signIn, signUp, signOut } = authClient;
