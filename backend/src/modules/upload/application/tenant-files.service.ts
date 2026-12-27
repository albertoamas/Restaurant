import { Injectable } from '@nestjs/common';
import { readdir, rm, rmdir } from 'fs/promises';
import { join } from 'path';
import { StorageQuotaService } from './storage-quota.service';

/** Solo un archivo suelto en `uploads/`: nada de subcarpetas ni "..". */
const LOOSE_URL = /^\/uploads\/([\w-]+\.\w+)$/;

/** Borra las fotos de un negocio eliminado. */
@Injectable()
export class TenantFilesService {
  constructor(private readonly storage: StorageQuotaService) {}

  async removeAll(tenantId: string, { loose, keep }: { loose: string[]; keep: string[] }): Promise<void> {
    const dir = this.storage.tenantDir(tenantId);
    const kept = new Set(keep);
    const names = await readdir(dir).catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') return null; // nunca subió fotos
      throw err;
    });

    for (const name of names ?? []) {
      if (!kept.has(`/uploads/${tenantId}/${name}`)) await rm(join(dir, name), { force: true, recursive: true });
    }
    if (names && !names.some((name) => kept.has(`/uploads/${tenantId}/${name}`))) await rmdir(dir);

    for (const url of loose) {
      const name = LOOSE_URL.exec(url)?.[1];
      if (name && !kept.has(url)) await rm(join(dir, '..', name), { force: true });
    }
  }
}
