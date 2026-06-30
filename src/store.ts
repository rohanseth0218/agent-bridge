import fs from "node:fs";
import path from "node:path";

export class JsonStore<T extends Record<string, unknown>> {
  constructor(private readonly file: string) {}

  read(): T {
    try {
      return JSON.parse(fs.readFileSync(this.file, "utf8")) as T;
    } catch {
      return {} as T;
    }
  }

  write(value: T): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(value, null, 2) + "\n");
  }

  get(key: string): string | undefined {
    const data = this.read();
    const value = data[key];
    return typeof value === "string" ? value : undefined;
  }

  set(key: string, value: string): void {
    const data = this.read();
    data[key as keyof T] = value as T[keyof T];
    this.write(data);
  }
}
