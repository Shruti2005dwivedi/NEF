import { writeFile } from "node:fs/promises";

const origin = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const response = await fetch(new URL("/openapi.json", origin));
if (!response.ok) throw new Error("OpenAPI request failed with status " + response.status);
const path = new URL("../openapi.json", import.meta.url);
await writeFile(path, JSON.stringify(await response.json(), null, 2) + "\n");
