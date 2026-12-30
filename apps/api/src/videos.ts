import { ObjectId, GridFSBucket, type Db, type GridFSFile } from "mongodb";

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEOS_PER_PLACE = 12;
export const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/ogg"]);

export interface PlaceVideo {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

interface PlaceVideoMetadata {
  userId: string;
  placeId: string;
  contentType: string;
  originalName: string;
}

export interface PlaceVideoRepository {
  count(userId: string, placeId: string): Promise<number>;
  list(userId: string, placeId: string): Promise<PlaceVideo[]>;
  upload(userId: string, placeId: string, name: string, contentType: string, data: Buffer): Promise<PlaceVideo>;
  read(userId: string, placeId: string, videoId: string): Promise<{ video: PlaceVideo; data: Buffer } | null>;
  remove(userId: string, placeId: string, videoId: string): Promise<boolean>;
  removeForPlace(userId: string, placeId: string): Promise<void>;
}

function videoFilter(userId: string, placeId: string) {
  return { "metadata.userId": userId, "metadata.placeId": placeId };
}

function summary(file: GridFSFile): PlaceVideo {
  const metadata = file.metadata as PlaceVideoMetadata | undefined;
  return {
    id: file._id.toHexString(),
    name: metadata?.originalName ?? file.filename,
    contentType: metadata?.contentType ?? "application/octet-stream",
    size: file.length,
    uploadedAt: file.uploadDate.toISOString(),
  };
}

export class MongoPlaceVideoRepository implements PlaceVideoRepository {
  private readonly bucket: GridFSBucket;

  constructor(db: Db) {
    this.bucket = new GridFSBucket(db, { bucketName: "placeVideos" });
  }

  async count(userId: string, placeId: string): Promise<number> {
    return (await this.bucket.find(videoFilter(userId, placeId)).limit(MAX_VIDEOS_PER_PLACE + 1).toArray()).length;
  }

  async list(userId: string, placeId: string): Promise<PlaceVideo[]> {
    const files = await this.bucket.find(videoFilter(userId, placeId)).sort({ uploadDate: 1 }).toArray();
    return files.map(summary);
  }

  async upload(
    userId: string,
    placeId: string,
    name: string,
    contentType: string,
    data: Buffer,
  ): Promise<PlaceVideo> {
    const safeName = name.replace(/[\\/\0\r\n]/g, "_").slice(0, 160) || "place-video";
    const upload = this.bucket.openUploadStream(safeName, {
      metadata: { userId, placeId, contentType, originalName: safeName } satisfies PlaceVideoMetadata,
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

  async read(userId: string, placeId: string, videoId: string): Promise<{ video: PlaceVideo; data: Buffer } | null> {
    if (!ObjectId.isValid(videoId)) return null;
    const id = new ObjectId(videoId);
    const file = await this.bucket.find({ _id: id, ...videoFilter(userId, placeId) }).limit(1).next();
    if (!file) return null;

    const chunks: Buffer[] = [];
    for await (const chunk of this.bucket.openDownloadStream(id)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return { video: summary(file), data: Buffer.concat(chunks) };
  }

  async remove(userId: string, placeId: string, videoId: string): Promise<boolean> {
    if (!ObjectId.isValid(videoId)) return false;
    const id = new ObjectId(videoId);
    const file = await this.bucket.find({ _id: id, ...videoFilter(userId, placeId) }).limit(1).next();
    if (!file) return false;
    await this.bucket.delete(id);
    return true;
  }

  async removeForPlace(userId: string, placeId: string): Promise<void> {
    const files = await this.bucket.find(videoFilter(userId, placeId)).toArray();
    await Promise.all(files.map((file) => this.bucket.delete(file._id)));
  }
}
