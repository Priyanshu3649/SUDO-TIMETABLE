import fs from "node:fs/promises";
import path from "node:path";

export interface ObjectStorageAdapter {
  putObject(key: string, body: Buffer | string): Promise<{ key: string; url: string }>;
  getObject(key: string): Promise<Buffer | null>;
  deleteObject(key: string): Promise<void>;
}

/** Local filesystem object storage adapter for development / single-node deployments. */
export class LocalDiskStorageAdapter implements ObjectStorageAdapter {
  public constructor(private readonly baseDir = path.resolve(process.cwd(), "storage")) {}

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/^\/+/, "").replace(/\.\./g, "");
    return path.join(this.baseDir, normalized);
  }

  public async putObject(key: string, body: Buffer | string) {
    const target = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, body);
    return { key, url: `/storage/${key.replace(/^\/+/, "")}` };
  }

  public async getObject(key: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.resolveSafePath(key));
    } catch {
      return null;
    }
  }

  public async deleteObject(key: string): Promise<void> {
    await fs.rm(this.resolveSafePath(key), { force: true });
  }
}

export const objectStorage: ObjectStorageAdapter = new LocalDiskStorageAdapter();
