import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { expect, test as base } from "./game";

type Trouble = "none" | "hangs" | "fails" | "update without list";

class UnreliableServer {
  trouble: Trouble = "none";
  private readonly server: Server;

  constructor(realAddress: string) {
    this.server = createServer(async (request, response) => {
      const path = request.url!;
      if (this.trouble === "hangs") return;
      const isUpdate = this.trouble === "update without list";
      if (this.trouble === "fails" || (isUpdate && path === "/assets/list.json")) {
        response.writeHead(503).end();
        return;
      }
      const real = await fetch(realAddress + path);
      const body = Buffer.from(await real.arrayBuffer());
      const changed = isUpdate && path === "/sw.js" ? Buffer.concat([body, Buffer.from("\n// newer")]) : body;
      response.writeHead(real.status, {
        "Content-Type": real.headers.get("Content-Type") ?? "",
        "Cache-Control": "no-store",
      });
      response.end(changed);
    });
  }

  async start() {
    await new Promise<void>((started) => this.server.listen(0, started));
    return `http://localhost:${(this.server.address() as AddressInfo).port}`;
  }

  stop() {
    this.server.closeAllConnections();
    this.server.close();
  }
}

const test = base.extend<{ server: UnreliableServer }>({
  server: async ({}, use) => {
    const server = new UnreliableServer("http://localhost:4173");
    await use(server);
    server.stop();
  },
  baseURL: async ({ server }, use) => use(await server.start()),
});

const waitUntilSaved = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));

const savedFiles = (page: Page) =>
  page.evaluate(async () => {
    const caching = (await caches.keys()).map(async (name) => (await caches.open(name)).keys());
    return (await Promise.all(caching)).flat().length;
  });

for (const trouble of ["hangs", "fails"] as const) {
  test(`plays from the saved copy when the server ${trouble}`, async ({ game, page, server }) => {
    await game.open({ cards: { wolf: 2, seer: 1, robber: 1, villager: 2 } });
    await waitUntilSaved(page);
    server.trouble = trouble;
    await page.reload({ timeout: 5000 });
    await game.begin();
    await expect(page.locator("#lamp")).not.toHaveJSProperty("naturalWidth", 0);
    await game.skipTo("Seer");
    await expect.poll(() => game.heard()).toContain("seer_wake");
  });
}

test("keeps the saved copy when an update fails", async ({ game, page, server }) => {
  await game.open();
  await waitUntilSaved(page);
  const before = await savedFiles(page);
  server.trouble = "update without list";
  const outcome = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const updating = new Promise<string>((done) => {
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing!;
        worker.addEventListener("statechange", () => {
          if (["activated", "redundant"].includes(worker.state)) done(worker.state);
        });
      });
    });
    await registration.update().catch(() => {});
    return updating;
  });
  expect(outcome).toBe("redundant");
  expect(await savedFiles(page)).toBeGreaterThanOrEqual(before);
});
