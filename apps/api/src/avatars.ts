import { GridFSBucket, ObjectId, type Db, type GridFSFile } from "mongodb";

export const MAX_AVATAR_BYTES = 8 * 1024 * 1024;
export const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

export interface Avatar {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

interface AvatarMetadata {
  userId: string;
  contentType: string;
  originalName: string;
}

export interface AvatarRepository {
  upload(userId: string, name: string, contentType: string, data: Buffer): Promise<Avatar>;
  read(userId: string, avatarId: string): Promise<{ avatar: Avatar; data: Buffer } | null>;
  /** Removes every stored avatar for the user, optionally keeping one file id. */
  removeForUser(userId: string, exceptId?: string): Promise<void>;
}

function ownerFilter(userId: string) {
  return { "metadata.userId": userId };
}

function summary(file: GridFSFile): Avatar {
  const metadata = file.metadata as AvatarMetadata | undefined;
  return {
    id: file._id.toHexString(),
    name: metadata?.originalName ?? file.filename,
    contentType: metadata?.contentType ?? "application/octet-stream",
    size: file.length,
    uploadedAt: file.uploadDate.toISOString(),
  };
}

export class MongoAvatarRepository implements AvatarRepository {
  private readonly bucket: GridFSBucket;

  constructor(db: Db) {
    this.bucket = new GridFSBucket(db, { bucketName: "userAvatars" });
  }

  async upload(userId: string, name: string, contentType: string, data: Buffer): Promise<Avatar> {
    const safeName = name.replace(/[\\/\0\r\n]/g, "_").slice(0, 160) || "avatar";
    const upload = this.bucket.openUploadStream(safeName, {
      metadata: { userId, contentType, originalName: safeName } satisfies AvatarMetadata,
    });
    await new Promise<void>((resolve, reject) => {
      upload.once("error", reject);
      upload.once("finish", resolve);
      upload.end(data);
    });

    return {
      id: upload.id.toHexString(),
      name: safeName,
      contentType,
      size: data.length,
      uploadedAt: new Date().toISOString(),
    };
  }

  async read(userId: string, avatarId: string): Promise<{ avatar: Avatar; data: Buffer } | null> {
    if (!ObjectId.isValid(avatarId)) return null;
    const id = new ObjectId(avatarId);
    const file = await this.bucket.find({ _id: id, ...ownerFilter(userId) }).limit(1).next();
    if (!file) return null;

    const chunks: Buffer[] = [];
    for await (const chunk of this.bucket.openDownloadStream(id)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return { avatar: summary(file), data: Buffer.concat(chunks) };
  }

  async removeForUser(userId: string, exceptId?: string): Promise<void> {
    const files = await this.bucket.find(ownerFilter(userId)).toArray();
    const stale = exceptId ? files.filter((file) => file._id.toHexString() !== exceptId) : files;
    await Promise.all(stale.map((file) => this.bucket.delete(file._id)));
  }
}
