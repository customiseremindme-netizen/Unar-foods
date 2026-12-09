import { afterEach, describe, expect, it } from "vitest";
import { connectionSecurity } from "@/lib/db/pool";

const KEYS = ["DB_SSL", "DB_SSL_CA", "DB_ALLOW_PUBLIC_KEY_RETRIEVAL"] as const;
afterEach(() => {
  for (const k of KEYS) delete process.env[k];
});

describe("database connection security", () => {
  it("allows the MySQL 8 public-key login only for a database on this machine", () => {
    expect(connectionSecurity("localhost").allowPublicKeyRetrieval).toBe(true);
    expect(connectionSecurity("127.0.0.1").allowPublicKeyRetrieval).toBe(true);
    expect(connectionSecurity("db.example.com").allowPublicKeyRetrieval).toBe(false);
    expect(connectionSecurity("10.0.0.5").ssl).toBeUndefined();
  });

  it("uses verified TLS when DB_SSL is on, and then never fetches the key in the clear", () => {
    process.env.DB_SSL = "true";
    const s = connectionSecurity("db.example.com");
    expect(s.ssl).toEqual({ rejectUnauthorized: true, minVersion: "TLSv1.2" });
    expect(s.allowPublicKeyRetrieval).toBe(false);
  });

  it("accepts a CA certificate and an explicit opt-in for remote key retrieval", () => {
    process.env.DB_SSL_CA = "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----";
    expect(connectionSecurity("db.example.com").ssl?.ca).toContain("\nabc\n");
    delete process.env.DB_SSL_CA;
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL = "true";
    expect(connectionSecurity("db.example.com").allowPublicKeyRetrieval).toBe(true);
  });
});
