/**
 * Encryption at rest for YouTube secrets (docs/decisions/phase-5.md §7): refresh tokens, PKCE verifiers and
 * resumable upload session URIs. AES-256-GCM with a fresh 12-byte IV per value and an optional context
 * (the row it belongs to) bound in as associated data, so a value copied to another row doesn't decrypt.
 * The key is SHA-256 of STRIX_TOKEN_KEY, else of <repo>/.strix/token.key (made once by readOrCreateSecret).
 */
import crypto from "node:crypto";
import { readOrCreateSecret, TOKEN_KEY_FILE } from "@strix/db";

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class TokenCipher {
  private readonly key: Buffer;

  constructor(secret: string) {
    if (!secret) throw new Error("TokenCipher needs a secret");
    this.key = crypto.createHash("sha256").update(secret, "utf8").digest();
  }

  /** The cipher for this computer: STRIX_TOKEN_KEY, else .strix/token.key under `root`. */
  static forRoot(root: string, envValue?: string | null): TokenCipher {
    return new TokenCipher(readOrCreateSecret(root, TOKEN_KEY_FILE, envValue));
  }

  /** `v1.<base64url(iv | tag | ciphertext)>`. */
  encrypt(plain: string, context = ""): string {
    const iv = crypto.randomBytes(IV_BYTES);
    const c = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    c.setAAD(Buffer.from(context, "utf8"));
    const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
    return `${VERSION}.${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")}`;
  }

  /** The plain text, or an error when the value was tampered with, made with another key or for another context. */
  decrypt(value: string, context = ""): string {
    const [version, data] = value.split(".", 2);
    if (version !== VERSION || !data) throw new Error("Not an encrypted token");
    const raw = Buffer.from(data, "base64url");
    if (raw.length < IV_BYTES + TAG_BYTES) throw new Error("Not an encrypted token");
    const d = crypto.createDecipheriv("aes-256-gcm", this.key, raw.subarray(0, IV_BYTES));
    d.setAAD(Buffer.from(context, "utf8"));
    d.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    try {
      return Buffer.concat([d.update(raw.subarray(IV_BYTES + TAG_BYTES)), d.final()]).toString("utf8");
    } catch {
      throw new Error("The token can't be decrypted (another key, or it was changed)");
    }
  }
}
