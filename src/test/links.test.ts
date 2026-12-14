import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../db/pool";
import { createApp } from "../app";

const app = createApp();

beforeEach(async () => {
  await pool.query("TRUNCATE links");
});

afterAll(async () => {
  await pool.end();
});

describe("links", () => {
  it("creates a link and redirects to it", async () => {
    const created = await request(app)
      .post("/api/v1/links")
      .send({ url: "https://example.com/a" })
      .expect(201);
    expect(created.body.code).toMatch(/^[0-9A-Za-z]{7}$/);

    const r = await request(app).get(`/${created.body.code}`).expect(302);
    expect(r.headers.location).toBe("https://example.com/a");
  });

  it("rejects javascript: URLs", async () => {
    await request(app)
      .post("/api/v1/links")
      .send({ url: "javascript:alert(1)" })
      .expect(400);
  });

  it("returns 409 when an alias is taken", async () => {
    await request(app)
      .post("/api/v1/links")
      .send({ url: "https://a.com", alias: "promo" })
      .expect(201);
    await request(app)
      .post("/api/v1/links")
      .send({ url: "https://b.com", alias: "promo" })
      .expect(409);
  });

  it("rejects reserved aliases in any case", async () => {
    await request(app)
      .post("/api/v1/links")
      .send({ url: "https://a.com", alias: "API" })
      .expect(400);
  });

  it("returns 410 for a disabled link", async () => {
    const { body } = await request(app)
      .post("/api/v1/links")
      .send({ url: "https://a.com" });
    await request(app).delete(`/api/v1/links/${body.code}`).expect(204);
    await request(app).get(`/${body.code}`).expect(410);
  });

  it("returns 404 for junk paths", async () => {
    await request(app).get("/wp-login.php").expect(404);
  });
});
