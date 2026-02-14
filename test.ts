import { assertRejects } from "jsr:@std/assert@1.0.18";
const port = 9999;

const brokenURL = `http://127.0.0.1:${port}/`;

// If the server correctly reads all of the body, then there's no problem:
const fixedURL = `http://127.0.0.1:${port}/?drain=true`;

// Bigger files seem to trigger this more reliably:
const bigFile = new Uint8Array(1024 * 1024 * 50);

async function get(): Promise<void> {
  // GETs always work OK because there's no body.
  const r = await fetch(brokenURL);
  if (!r.ok) throw { result: r, status: r.status, statusText: r.statusText };
}

async function put(url: string) {
  const abort = new AbortController();
  const { signal } = abort;

  const r = await fetch(url, { method: "PUT", body: bigFile, signal });
  abort.abort();
  if (!r.ok) {
    throw { result: r, status: r.status, statusText: r.statusText };
  }
}

Deno.test("properly attribute HTTP error", async (t) => {
  await t.step("Initial requests work fine", async () => {
    await get();
    await get();
    await get();
    await get();
    await get();
    await get();
  });

  // This causes the keepalive connection to error, but in such a way that this
  // call to Deno's fetch() still succeeds
  await t.step(
    "This should throw an error because the connection is aborted.",
    async () => {
      await assertRejects(async () => await put(brokenURL));
    },
  );

  // This tries to reuse the keepalive connection that has been closed and dies.
  // IMO, this is a bug. As with a connection pool, it's best to make sure the
  // existing connection is still valid before trying to reuse it.
  await t.step("Should succeed like the other GET requests", async () => {
    await get();
  });
});
