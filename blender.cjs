// Only mounted on a loopback-only server. Blender is a file converter, not a sandbox.
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { execFile } = require("node:child_process");
const run = require("node:util").promisify(execFile);
const max = 120 * 1024 ** 2;
function findBlender() {
  const candidates = [process.env.BLENDER_PATH];
  const exe = process.platform === "win32" ? "blender.exe" : "blender";
  if (process.platform === "win32") {
    const base = path.join(
      process.env.ProgramFiles || "C:\\Program Files",
      "Blender Foundation",
    );
    try {
      for (const name of fs
        .readdirSync(base)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true })))
        candidates.push(path.join(base, name, exe));
    } catch {}
  } else candidates.push("/Applications/Blender.app/Contents/MacOS/Blender");
  for (const folder of (process.env.PATH || "").split(path.delimiter))
    if (path.isAbsolute(folder)) candidates.push(path.join(folder, exe));
  return candidates.find(
    (p) =>
      p &&
      path.isAbsolute(p) &&
      fs.statSync(p, { throwIfNoEntry: false })?.isFile(),
  );
}
const executable = findBlender();
const script = path.join(__dirname, "convert-model.py");
const available = !!executable && fs.existsSync(script);
let busy = false;
function valid(bytes, isGLB) {
  if (bytes.length < 20) return false;
  if (!isGLB)
    return (
      bytes.subarray(0, 7).toString() === "BLENDER" ||
      bytes.readUInt32LE(0) === 0xfd2fb528 ||
      bytes.readUInt16LE(0) === 0x8b1f
    );
  if (
    bytes.readUInt32LE(0) !== 0x46546c67 ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length
  )
    return false;
  try {
    const j = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    );
    return (
      !!j.meshes?.length &&
      [...(j.buffers || []), ...(j.images || [])].every(
        (v) => !v.uri || /^data:/.test(v.uri),
      )
    );
  } catch {
    return false;
  }
}
async function convert(req, res, send, exporting) {
  if (!available)
    return send(res, 503, {
      error:
        "Blender was not found. Install Blender or set BLENDER_PATH and restart.",
    });
  if (busy)
    return send(res, 409, {
      error: "Blender is working on another file. Try again shortly.",
    });
  const n = Number(req.headers["content-length"]);
  if (!Number.isSafeInteger(n) || n < 20 || n > max)
    return send(res, 413, { error: "Select a file up to 120 MB." });
  busy = true;
  let dir;
  try {
    const data = Buffer.alloc(n);
    let offset = 0;
    for await (const chunk of req) {
      if (offset + chunk.length > n) throw Error();
      offset += chunk.copy(data, offset);
    }
    if (offset !== n || !valid(data, exporting))
      return send(res, 422, {
        error: "Incorrect file format or missing embedded data.",
      });
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "af-studio-"));
    const input = path.join(dir, exporting ? "in.glb" : "in.blend");
    const output = path.join(dir, exporting ? "studio.blend" : "studio.glb");
    await fs.promises.writeFile(input, data, { flag: "wx" });
    const env = {
      TEMP: dir,
      TMP: dir,
      TMPDIR: dir,
      HOME: dir,
      USERPROFILE: dir,
      APPDATA: dir,
      LOCALAPPDATA: dir,
      BLENDER_USER_CONFIG: dir,
      BLENDER_USER_SCRIPTS: dir,
    };
    for (const name of ["SystemRoot", "WINDIR", "PATH", "ProgramFiles", "LANG"])
      if (process.env[name]) env[name] = process.env[name];
    await run(
      executable,
      [
        "--background",
        "--factory-startup",
        "--disable-autoexec",
        "--threads",
        "4",
        "--python-exit-code",
        "1",
        "--python",
        script,
        "--",
        input,
        output,
      ],
      {
        cwd: dir,
        env,
        windowsHide: true,
        timeout: 155000,
        killSignal: "SIGKILL",
        maxBuffer: 4 * 1024 ** 2,
      },
    );
    const stat = await fs.promises.lstat(output);
    if (!stat.isFile() || stat.size > max)
      return send(res, 413, {
        error:
          "Converted file exceeds 120 MB. Reduce textures or geometry in Blender.",
      });
    const result = await fs.promises.readFile(output);
    if (!valid(result, !exporting)) throw Error();
    res.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": "application/octet-stream",
      "Content-Length": result.length,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(result);
  } catch {
    if (!res.headersSent)
      send(res, 422, {
        error:
          "Blender could not convert this scene. Use visible meshes with packed textures, or simplify it and retry.",
      });
  } finally {
    if (dir)
      await fs.promises
        .rm(dir, { recursive: true, force: true, maxRetries: 3 })
        .catch(() => {});
    busy = false;
  }
}
module.exports = { available, convert };
