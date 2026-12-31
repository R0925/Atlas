import { describe, expect, it } from "vitest";
import type { AtlasAuth } from "../src/auth.js";
import type { Avatar, AvatarRepository } from "../src/avatars.js";
import { createApp } from "../src/app.js";
import { PlaceStore } from "../src/store.js";

const fixedNow = () => new Date("2026-06-01T12:00:00.000Z");

function makeFakeAvatars(): AvatarRepository {
  const files = new Map<string, { userId: string; name: string; contentType: string; data: Buffer }>();
  let next = 1;
  return {
    async upload(userId, name, contentType, data): Promise<Avatar> {
      const id = `avatar-${next++}`;
      files.set(id, { userId, name, contentType, data });
      return { id, name, contentType, size: data.length, uploadedAt: fixedNow().toISOString() };
    },
    async read(userId, avatarId) {
      const file = files.get(avatarId);
      if (!file || file.userId !== userId) return null;
      return {
        avatar: {
          id: avatarId,
          name: file.name,
          contentType: file.contentType,
          size: file.data.length,
          uploadedAt: fixedNow().toISOString(),
        },
        data: file.data,
      };
    },
    async removeForUser(userId, exceptId) {
      for (const [id, file] of files) {
        if (file.userId === userId && id !== exceptId) files.delete(id);
      }
    },
  };
}

function makeProfileApp(options: { hasPassword?: boolean } = {}) {
  let user = { id: "test-user", name: "Old Name", email: "old@example.test", image: null as string | null };
  let hasPassword = options.hasPassword ?? true;
  let storedPassword = hasPassword ? "old-password-123" : "";
  const auth = {
    api: {
      getSession: async () => ({ user }),
      updateUser: async ({ body }: { body: { name?: string; image?: string | null } }) => {
        if (body.name !== undefined) user = { ...user, name: body.name };
        if (body.image !== undefined) user = { ...user, image: body.image };
        return { status: true };
      },
      changePassword: async ({ body }: { body: { currentPassword: string; newPassword: string } }) => {
        if (!hasPassword) throw { body: { code: "CREDENTIAL_ACCOUNT_NOT_FOUND" } };
        if (body.currentPassword !== storedPassword) throw { body: { code: "INVALID_PASSWORD" } };
        storedPassword = body.newPassword;
        return { token: null, user };
      },
      setPassword: async ({ body }: { body: { newPassword: string } }) => {
        if (hasPassword) throw { body: { code: "PASSWORD_ALREADY_SET" } };
        storedPassword = body.newPassword;
        hasPassword = true;
        return { status: true };
      },
    },
  } as unknown as AtlasAuth;
  const avatars = makeFakeAvatars();
  const credentials = { hasPassword: async () => hasPassword };
  const store = new PlaceStore({ filePath: null, seed: false, now: fixedNow });
  const app = createApp(store, { enableLogger: false, auth, avatars, credentials });
  return { app, userId: "test-user", storedPassword: () => storedPassword };
}

describe("profile routes", () => {
  it("updates the display name and returns the refreshed user", async () => {
    const { app } = makeProfileApp();
    const response = await app.request("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "  New Name  " }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { id: "test-user", name: "New Name", email: "old@example.test", image: null, hasPassword: true },
    });
  });

  it("rejects an empty display name", async () => {
    const { app } = makeProfileApp();
    const response = await app.request("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "   " }),
    });
    expect(response.status).toBe(422);
  });

  it("uploads, reads, replaces and removes an avatar for the current user only", async () => {
    const { app } = makeProfileApp();
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), "me.png");
    const upload = await app.request("/api/profile/avatar", { method: "POST", body: form });
    expect(upload.status).toBe(201);
    const uploaded = (await upload.json()) as { data: { image: string } };
    expect(uploaded.data.image).toMatch(/^\/api\/profile\/avatar\//);

    const avatarId = uploaded.data.image.split("/").pop()!;
    const read = await app.request(`/api/profile/avatar/${avatarId}`);
    expect(read.status).toBe(200);
    expect(read.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await read.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));

    const missing = await app.request("/api/profile/avatar/does-not-exist");
    expect(missing.status).toBe(404);

    const remove = await app.request("/api/profile/avatar", { method: "DELETE" });
    expect(remove.status).toBe(200);
    expect((await remove.json() as { data: { image: string | null } }).data.image).toBeNull();
    const gone = await app.request(`/api/profile/avatar/${avatarId}`);
    expect(gone.status).toBe(404);
  });

  it("rejects unsupported avatar file types", async () => {
    const { app } = makeProfileApp();
    const form = new FormData();
    form.append("file", new Blob(["hello"], { type: "text/plain" }), "notes.txt");
    const response = await app.request("/api/profile/avatar", { method: "POST", body: form });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "AVATAR_TYPE_UNSUPPORTED" } });
  });

  it("changes the password after verifying the current one", async () => {
    const { app, storedPassword } = makeProfileApp();
    const wrong = await app.request("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: "not-the-password", newPassword: "a-new-password-456" }),
    });
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toMatchObject({ error: { code: "INVALID_PASSWORD" } });
    expect(storedPassword()).toBe("old-password-123");

    const right = await app.request("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: "old-password-123", newPassword: "a-new-password-456" }),
    });
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({ data: { hasPassword: true } });
    expect(storedPassword()).toBe("a-new-password-456");
  });

  it("requires a current password for accounts that already have one", async () => {
    const { app } = makeProfileApp();
    const response = await app.request("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: "a-new-password-456" }),
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "CURRENT_PASSWORD_REQUIRED" } });
  });

  it("lets an OAuth-only account set its first password", async () => {
    const { app, storedPassword } = makeProfileApp({ hasPassword: false });
    const profile = await app.request("/api/profile");
    expect(await profile.json()).toMatchObject({ data: { hasPassword: false } });

    const response = await app.request("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: "first-password-789" }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: { hasPassword: true } });
    expect(storedPassword()).toBe("first-password-789");
  });
});
