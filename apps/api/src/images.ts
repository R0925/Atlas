import { ObjectId, GridFSBucket, type Db, type GridFSFile } from "mongodb";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGES_PER_PLACE = 24;
export const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

export interface PlaceImage {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

interface PlaceImageMetadata {
  userId: string;
  placeId: string;
  contentType: string;
  originalName: string;
}

export interface PlaceImageRepository {
  count(userId: string, placeId: string): Promise<number>;
  list(userId: string, placeId: string): Promise<PlaceImage[]>;
  upload(userId: string, placeId: string, name: string, contentType: string, data: Buffer): Promise<PlaceImage>;
  read(userId: string, placeId: string, imageId: string): Promise<{ image: PlaceImage; data: Buffer } | null>;
  remove(userId: string, placeId: string, imageId: string): Promise<boolean>;
  removeForPlace(userId: string, placeId: string): Promise<void>;
}

function imageFilter(userId: string, placeId: string) {
  return { "metadata.userId": userId, "metadata.placeId": placeId };
}

function summary(file: GridFSFile): PlaceImage {
  const metadata = file.metadata as PlaceImageMetadata | undefined;
  return {
    id: file._id.toHexString(),
    name: metadata?.originalName ?? file.filename,
    contentType: metadata?.contentType ?? "application/octet-stream",
    size: file.length,
    uploadedAt: file.uploadDate.toISOString(),
  };
}

export class MongoPlaceImageRepository implements PlaceImageRepository {
  private readonly bucket: GridFSBucket;

  constructor(db: Db) {
    this.bucket = new GridFSBucket(db, { bucketName: "placeImages" });
  }

  async count(userId: string, placeId: string): Promise<number> {
    return (await this.bucket.find(imageFilter(userId, placeId)).limit(MAX_IMAGES_PER_PLACE + 1).toArray()).length;
  }

  async list(userId: string, placeId: string): Promise<PlaceImage[]> {
    const files = await this.bucket.find(imageFilter(userId, placeId)).sort({ uploadDate: 1 }).toArray();
    return files.map(summary);
  }

  async upload(
    userId: string,
    placeId: string,
    name: string,
    contentType: string,
    data: Buffer,
  ): Promise<PlaceImage> {
    const safeName = name.replace(/[\\/\0\r\n]/g, "_").slice(0, 160) || "place-photo";
    const upload = this.bucket.openUploadStream(safeName, {
      metadata: { userId, placeId, contentType, originalName: safeName } satisfies PlaceImageMetadata,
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

  async read(userId: string, placeId: string, imageId: string): Promise<{ image: PlaceImage; data: Buffer } | null> {
    if (!ObjectId.isValid(imageId)) return null;
    const id = new ObjectId(imageId);
    const file = await this.bucket.find({ _id: id, ...imageFilter(userId, placeId) }).limit(1).next();
    if (!file) return null;

    const chunks: Buffer[] = [];
    for await (const chunk of this.bucket.openDownloadStream(id)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return { image: summary(file), data: Buffer.concat(chunks) };
  }

  async remove(userId: string, placeId: string, imageId: string): Promise<boolean> {
    if (!ObjectId.isValid(imageId)) return false;
    const id = new ObjectId(imageId);
    const file = await this.bucket.find({ _id: id, ...imageFilter(userId, placeId) }).limit(1).next();
    if (!file) return false;
    await this.bucket.delete(id);
    return true;
  }

  async removeForPlace(userId: string, placeId: string): Promise<void> {
    const files = await this.bucket.find(imageFilter(userId, placeId)).toArray();
    await Promise.all(files.map((file) => this.bucket.delete(file._id)));
  }
}
