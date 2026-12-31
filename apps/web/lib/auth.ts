const AUTH_BASE = `${(process.env.NEXT_PUBLIC_API_BASE ?? "/backend").replace(/\/$/, "")}/api/auth`;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  hasPassword?: boolean;
  createdAt?: string;
}

export interface AuthSession {
  user: AuthUser;
}

export type OAuthProviderIcon = "google" | "github" | "generic";

export interface OAuthProviderInfo {
  id: string;
  name: string;
  icon: OAuthProviderIcon;
}

export interface AuthProviders {
  providers: OAuthProviderInfo[];
}

export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AuthRequestError";
  }
}

async function authRequest<T>(path: string, method: "GET" | "POST", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${AUTH_BASE}${path}`, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new AuthRequestError("NETWORK_ERROR", "NETWORK_ERROR", 0);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Better Auth normally returns JSON; status remains the fallback for an empty response.
  }

  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const error = record.error && typeof record.error === "object" ? (record.error as Record<string, unknown>) : record;
  if (!response.ok || (typeof record.code === "string" && "message" in record && !record.session && !record.user)) {
    throw new AuthRequestError(
      typeof error.message === "string" ? error.message : "AUTH_ERROR",
      typeof error.code === "string" ? error.code : `HTTP_${response.status}`,
      response.status,
    );
  }
  return payload as T;
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const payload = await authRequest<{ user?: AuthUser } | null>("/get-session", "GET");
  return payload?.user ? { user: payload.user } : null;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthSession> {
  const payload = await authRequest<{ user: AuthUser }>("/sign-in/email", "POST", { email, password });
  return { user: payload.user };
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<AuthSession> {
  const payload = await authRequest<{ user: AuthUser }>("/sign-up/email", "POST", { name, email, password });
  return { user: payload.user };
}

export async function signOut(): Promise<void> {
  await authRequest<unknown>("/sign-out", "POST", {});
}

export async function getAuthProviders(): Promise<AuthProviders> {
  return authRequest<AuthProviders>("/providers", "GET");
}

export async function getOAuthSignInUrl(provider: string, callbackURL: string): Promise<string> {
  const response = await authRequest<{ url?: string }>("/sign-in/social", "POST", {
    provider,
    callbackURL,
    errorCallbackURL: callbackURL,
    newUserCallbackURL: callbackURL,
  });
  if (!response.url) throw new AuthRequestError("OAUTH_URL_MISSING", "UNKNOWN_ERROR", 500);
  return response.url;
}
