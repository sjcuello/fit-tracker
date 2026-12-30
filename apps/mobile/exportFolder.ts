// Where an export is saved on the phone (openspec/changes/app-export-ranges): a folder the person picks once with
// Android's picker (Storage Access Framework, no storage permission), remembered; picked again when it is gone or its
// permission was taken away. iOS later, behind this same function.

import type { ExportFile } from '@fit-tracker/storage';
import { Directory } from 'expo-file-system';

import { readSetting, writeSetting } from './localDatabase';

const FOLDER_KEY = 'export.folder';

const cancelled = (failure: unknown) =>
  (failure as { code?: string } | null)?.code === 'ERR_PICKER_CANCELLED' || /cancel/i.test(String(failure));

/** The folder the person picks, or undefined when they close the picker. */
async function pick(): Promise<Directory | undefined> {
  try {
    const folder = await Directory.pickDirectoryAsync();
    await writeSetting(FOLDER_KEY, folder.uri);
    return folder;
  } catch (failure) {
    if (cancelled(failure)) return undefined;
    throw failure;
  }
}

/** `name`, or `name (2)`… when it is taken. */
function free(parent: Directory, name: string): string {
  const taken = new Set(parent.list().map((entry) => entry.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} (${n})`)) n++;
  return `${name} (${n})`;
}

/**
 * Writes `files` in a new folder `fit-tracker <period>` inside the chosen one, a chunk at a time. Returns where they
 * went ("fit-tracker/fit-tracker 2026-12-24 a 2026-12-30"), or undefined when the person closed the picker.
 */
export async function saveExport(period: string, files: readonly ExportFile[]): Promise<string | undefined> {
  const stored = await readSetting<string>(FOLDER_KEY);
  const open = (): Directory | undefined => {
    if (!stored) return undefined;
    try {
      const folder = new Directory(stored);
      return folder.exists ? folder : undefined;
    } catch {
      return undefined;
    }
  };
  let parent = open() ?? (await pick());
  if (!parent) return undefined;
  let folder: Directory;
  try {
    folder = parent.createDirectory(free(parent, `fit-tracker ${period}`));
  } catch (failure) {
    // A remembered folder whose permission was taken away: ask for one again.
    if (!stored || parent.uri !== stored) throw failure;
    parent = await pick();
    if (!parent) return undefined;
    folder = parent.createDirectory(free(parent, `fit-tracker ${period}`));
  }
  for (const f of files) {
    const file = folder.createFile(f.name, f.name.endsWith('.csv') ? 'text/csv' : 'text/plain');
    for await (const chunk of f.chunks()) await file.write(chunk, { append: true });
  }
  return `${parent.name}/${folder.name}`;
}
