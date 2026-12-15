import fs from "node:fs";
import path from "node:path";
import { AppSettingsSchema, AppSettingsUpdateSchema, type AppSettings, type HarnessId } from "@strix/shared";
import { readJson, writeJson } from "../util/fs";
import { HttpError, issuesFromZod } from "./http";

/** The web app's Settings, kept in a JSON file in the local data folder (<root>/.strix, gitignored). */
export class SettingsStore {
  constructor(
    readonly file: string,
    private readonly defaults: AppSettings,
  ) {}

  static defaultsFor(harness: HarnessId): AppSettings {
    return {
      harness,
      model: "",
      defaultStyle: "kinetic-explainer",
      defaultVoice: { provider: "kokoro", voiceId: "am_michael", speed: 1 },
      defaultLanguage: "en",
    };
  }

  /** Saved settings over the defaults. A damaged file falls back to the defaults (and says so once). */
  get(): AppSettings {
    if (!fs.existsSync(this.file)) return { ...this.defaults };
    try {
      return AppSettingsSchema.parse({ ...this.defaults, ...readJson<Record<string, unknown>>(this.file) });
    } catch (e) {
      console.warn(
        `Ignoring ${path.basename(this.file)} (${(e as Error).message.split("\n")[0]}); using the defaults.`,
      );
      return { ...this.defaults };
    }
  }

  /** Merge the keys present in `patch` (validated) and save. */
  update(patch: Record<string, unknown>): AppSettings {
    const parsed = AppSettingsUpdateSchema.safeParse(patch);
    if (!parsed.success) throw new HttpError(400, "The settings have problems", issuesFromZod(parsed.error));
    // Partial parsing fills defaults (model "", language "en"): only keys the request sent may change.
    const sent = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => k in patch));
    const next = AppSettingsSchema.parse({ ...this.get(), ...sent });
    writeJson(this.file, next);
    return next;
  }
}
