import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AuthRequestError,
  getAuthProviders,
  getAuthSession,
  getOAuthSignInUrl,
  signInWithEmail,
  signOut,
  signUpWithEmail,
} from "../lib/auth";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockFetch(response: Response | (() => Promise<Response>)) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    return typeof response === "function" ? response() : response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("Atlas account API client", () => {
  const user = { id: "user-1", name: "Atlas User", email: "user@example.com" };

  it("loads the current session through the same-origin proxy with cookies", async () => {
    const fetchMock = mockFetch(jsonResponse({ session: { id: "session-1" }, user }));

    await expect(getAuthSession()).resolves.toEqual({ user });
    expect(fetchMock).toHaveBeenCalledWith(
      "/backend/api/auth/get-session",
      expect.objectContaining({ method: "GET", credentials: "include" }),
    );
  });

  it("returns null when the visitor is logged out", async () => {
    mockFetch(jsonResponse(null));
    await expect(getAuthSession()).resolves.toBeNull();
  });

  it("lists configured OAuth2 providers", async () => {
    const fetchMock = mockFetch(
      jsonResponse({
        providers: [
          { id: "google", name: "Google", icon: "google" },
          { id: "github", name: "GitHub", icon: "github" },
        ],
      }),
    );
    await expect(getAuthProviders()).resolves.toEqual({
      providers: [
        { id: "google", name: "Google", icon: "google" },
        { id: "github", name: "GitHub", icon: "github" },
      ],
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/auth/providers");
  });

  it("starts OAuth2 with the selected provider and a localized callback URL", async () => {
    const fetchMock = mockFetch(jsonResponse({ url: "https://accounts.google.com/o/oauth2/v2/auth?state=test" }));
    const callbackURL = "http://localhost:3000/fa";
    await expect(getOAuthSignInUrl("google", callbackURL)).resolves.toContain("accounts.google.com");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/auth/sign-in/social");
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      provider: "google",
      callbackURL,
      errorCallbackURL: callbackURL,
      newUserCallbackURL: callbackURL,
    });
  });

  it("sends name, email and password when registering", async () => {
    const fetchMock = mockFetch(jsonResponse({ token: "opaque", user }));

    await expect(signUpWithEmail("Atlas User", user.email, "a-strong-password")).resolves.toEqual({ user });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/auth/sign-up/email");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ name: "Atlas User", email: user.email, password: "a-strong-password" }),
    });
  });

  it("signs in with email and maps Better Auth errors", async () => {
    const fetchMock = mockFetch(jsonResponse({ user, token: "opaque" }));
    await expect(signInWithEmail(user.email, "a-strong-password")).resolves.toEqual({ user });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/auth/sign-in/email");

    mockFetch(jsonResponse({ code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" }, 401));
    await expect(signInWithEmail(user.email, "wrong-password")).rejects.toMatchObject({
      name: "AuthRequestError",
      code: "INVALID_EMAIL_OR_PASSWORD",
      status: 401,
    });
  });

  it("signs out through the session endpoint", async () => {
    const fetchMock = mockFetch(jsonResponse({ success: true }));
    await expect(signOut()).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/auth/sign-out");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "POST", credentials: "include", body: "{}" });
  });

  it("converts network failures into a stable error code", async () => {
    mockFetch(async () => { throw new TypeError("fetch failed"); });
    await expect(getAuthSession()).rejects.toBeInstanceOf(AuthRequestError);
    await expect(getAuthSession()).rejects.toMatchObject({ code: "NETWORK_ERROR", status: 0 });
  });
});
