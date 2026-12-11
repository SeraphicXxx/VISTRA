import type { AppointmentAttachmentDraft } from "@/features/patient/domain/models/appointment";
import { Directory, File, Paths } from "expo-file-system";

/**
 * A file that did not upload. `uri` points at the durable copy when the copy
 * worked, so a retry usually still works after the app restarts.
 */
export type PendingAttachment = AppointmentAttachmentDraft & {
  id: string;
  appointmentId: number;
};

const FOLDER = "pending-attachments";
const MANIFEST = "pending.json";

let cache: PendingAttachment[] | null = null;
let loading: Promise<PendingAttachment[]> | null = null;

const folder = () => new Directory(Paths.document, FOLDER);
const manifest = () => new File(folder(), MANIFEST);

function ensureFolder(): Directory {
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function writeAll(files: PendingAttachment[]) {
  ensureFolder();
  const file = manifest();
  if (!file.exists) file.create();
  file.write(JSON.stringify(files));
}

/** Deletes copied files that no manifest entry points at any more. */
function pruneOrphans(files: PendingAttachment[]) {
  try {
    const dir = folder();
    if (!dir.exists) return;

    const keep = new Set(files.map((entry) => new File(entry.uri).name));

    for (const item of dir.list()) {
      if (!(item instanceof File) || item.name === MANIFEST || keep.has(item.name)) {
        continue;
      }

      try {
        item.delete();
      } catch {
        // A file that cannot be deleted now can be removed on a later load.
      }
    }
  } catch {
    // Failing to clean up must not hide the entries that did load.
  }
}

async function loadAll(): Promise<PendingAttachment[]> {
  try {
    const file = manifest();

    if (!file.exists) {
      cache = [];
    } else {
      const parsed = JSON.parse(await file.text()) as PendingAttachment[];

      // Ignore entries whose file is gone, so no dead retry is shown. The next
      // write drops them from the manifest.
      cache = parsed.filter((entry) => new File(entry.uri).exists);
    }
  } catch {
    cache = [];
    return cache;
  }

  // Cleanup runs here, before any staging call can copy a new file, and no
  // other load can run at the same time.
  pruneOrphans(cache);
  return cache;
}

async function readAll(): Promise<PendingAttachment[]> {
  if (cache) return cache;

  // Share one load (and one prune) between callers that start together.
  loading ??= loadAll();
  return loading;
}

export async function getPendingAttachments(
  appointmentId: number
): Promise<PendingAttachment[]> {
  const all = await readAll();
  return all.filter((entry) => entry.appointmentId === appointmentId);
}

/**
 * Copies each file into the app's document folder before saving it, because
 * picker output lives in the cache and can be removed by the system.
 * Returns the pending files now stored for this appointment.
 */
export async function stagePendingAttachments(
  appointmentId: number,
  files: AppointmentAttachmentDraft[]
): Promise<PendingAttachment[]> {
  const all = [...(await readAll())];
  const fresh = files.filter(
    (file) =>
      !all.some(
        (entry) =>
          entry.appointmentId === appointmentId &&
          entry.name === file.name &&
          entry.size === file.size
      )
  );
  if (fresh.length === 0) {
    return all.filter((entry) => entry.appointmentId === appointmentId);
  }

  const dir = ensureFolder();

  for (const file of fresh) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const safeName = file.name.replace(/[^\w.-]+/g, "_");
    const destination = new File(dir, `${id}-${safeName}`);

    let uri = file.uri;
    try {
      await new File(file.uri).copy(destination);
      uri = destination.uri;
    } catch {
      // Keep the original path so the retry can still work this session.
      // The entry is dropped on the next load once that file is gone.
    }

    all.push({ ...file, id, uri, appointmentId });
  }

  cache = all;
  writeAll(all);
  return all.filter((entry) => entry.appointmentId === appointmentId);
}

/**
 * Deletes every copied file and the manifest. Called on logout so a shared
 * device keeps no failed files or file names from the last patient.
 */
export async function clearPendingAttachments(): Promise<void> {
  cache = [];

  try {
    const dir = folder();
    if (!dir.exists) return;

    // Remove the index first: without it, a failed folder delete cannot bring
    // the file names back, and the next load prunes the leftover files.
    const file = manifest();
    if (file.exists) file.delete();

    dir.delete();
  } catch {
    // Logout must continue even if the folder cannot be removed.
  }
}

export async function removePendingAttachment(id: string): Promise<void> {
  const all = await readAll();
  const target = all.find((entry) => entry.id === id);
  const remaining = all.filter((entry) => entry.id !== id);

  cache = remaining;
  writeAll(remaining);

  if (target) {
    try {
      new File(target.uri).delete();
    } catch {
      // The copied file is already gone, so only the manifest matters.
    }
  }
}
