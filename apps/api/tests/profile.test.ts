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

function makeProfileApp() {
  let user = { id: "test-user", name: "Old Name", email: "old@example.test", image: null as string | null };
  const auth = {
    api: {
      getSession: async () => ({ user }),
      updateUser: async ({ body }: { body: { name?: string; image?: string | null } }) => {
        if (body.name !== undefined) user = { ...user, name: body.name };
        if (body.image !== undefined) user = { ...user, image: body.image };
        return { status: true };
      },
    },
  } as unknown as AtlasAuth;
  const avatars = makeFakeAvatars();
  const store = new PlaceStore({ filePath: null, seed: false, now: fixedNow });
  const app = createApp(store, { enableLogger: false, auth, avatars });
  return { app, userId: "test-user" };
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
      data: { id: "test-user", name: "New Name", email: "old@example.test", image: null },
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
});
