import spawn from "cross-spawn";

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface RunOptions {
  input?: string;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  /** Throw on non-zero exit (default true). */
  check?: boolean;
}

/** Run a command without a shell (cross-spawn handles Windows .cmd shims and quoting). */
export function run(cmd: string, args: string[], opts: RunOptions = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd,
      env: opts.env ?? process.env,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = opts.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          child.kill("SIGKILL");
        }, opts.timeoutMs)
      : null;
    child.stdout?.setEncoding("utf8").on("data", (d: string) => (stdout += d));
    child.stderr?.setEncoding("utf8").on("data", (d: string) => (stderr += d));
    child.on("error", (err: NodeJS.ErrnoException) => {
      if (timer) clearTimeout(timer);
      if (err.code === "ENOENT") reject(new Error(`Command not found: ${cmd}`));
      else reject(err);
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      if (timedOut) return reject(new Error(`${cmd} timed out after ${opts.timeoutMs} ms`));
      const res = { code: code ?? -1, stdout, stderr };
      if ((opts.check ?? true) && res.code !== 0) {
        const tail = (stderr || stdout).trim().split("\n").slice(-15).join("\n");
        return reject(new Error(`${cmd} exited with code ${res.code}\n${tail}`));
      }
      resolve(res);
    });
    // A child that exits before reading all of stdin (bad flag, not logged in) makes the write fail with
    // EPIPE; without a listener that error would crash the whole process. The exit code still reports it.
    child.stdin?.on("error", () => {});
    if (opts.input !== undefined) child.stdin?.end(opts.input);
    else child.stdin?.end();
  });
}

export async function commandExists(cmd: string, versionArg = "-version"): Promise<boolean> {
  try {
    await run(cmd, [versionArg], { timeoutMs: 15000 });
    return true;
  } catch {
    return false;
  }
}
