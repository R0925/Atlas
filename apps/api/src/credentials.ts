import { ObjectId, type Db } from "mongodb";

/** Reads whether a user has a Better Auth credential (email/password) account. */
export interface CredentialRepository {
  hasPassword(userId: string): Promise<boolean>;
}

interface AccountPasswordDoc {
  password?: string;
}

export class MongoCredentialRepository implements CredentialRepository {
  private readonly accounts;

  constructor(db: Db) {
    this.accounts = db.collection<AccountPasswordDoc>("account");
  }

  async hasPassword(userId: string): Promise<boolean> {
    if (!ObjectId.isValid(userId)) return false;
    const candidates: Array<string | ObjectId> = [new ObjectId(userId), userId];
    const account = await this.accounts.findOne(
      { userId: { $in: candidates }, providerId: "credential" },
      { projection: { password: 1 } },
    );
    return typeof account?.password === "string" && account.password.length > 0;
  }
}
