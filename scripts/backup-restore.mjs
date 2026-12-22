#!/usr/bin/env node

/**
 * SHAHA ONE — Automated Structured .shaha.zip Backup & Verification CLI
 *
 * Usage:
 *   node scripts/backup-restore.mjs export              # Exports structured .shaha.zip archive
 *   node scripts/backup-restore.mjs verify [archive]    # Verifies SHA-256 checksums of every file inside .shaha.zip
 *   node scripts/backup-restore.mjs list                # Lists available .shaha.zip archives
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');

const CRITICAL_ENTRIES = [
  { src: '.listings_store.json', dest: '01_stores/listings_store.json' },
  { src: '.users.json', dest: '01_stores/users.json' },
  { src: '.audit_logs.json', dest: '02_security/audit_logs.json' },
  { src: '.admin_members.json', dest: '02_security/admin_members.json' },
  { src: '.admin_auth.json', dest: '02_security/admin_auth.json' },
  { src: 'firestore.rules', dest: '03_firebase/firestore.rules' },
  { src: 'firestore.indexes.json', dest: '03_firebase/firestore.indexes.json' },
  { src: 'firebase-blueprint.json', dest: '03_firebase/firebase-blueprint.json' }
];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function createBackup() {
  ensureDir(BACKUPS_DIR);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archiveName = `shaha-server-backup-${timestamp}.shaha.zip`;
  const archivePath = path.join(BACKUPS_DIR, archiveName);

  const filesMap = {};
  const manifest = {
    format: 'SHAHA-ONE-BACKUP-V2',
    app: 'SHAHA ONE | شها ون',
    scope: 'server',
    version: '6.6.0',
    exportedAt: new Date().toISOString(),
    files: {},
    totalItems: 0
  };

  console.log(`[Backup] Creating structured archive: ${archivePath}`);

  for (const item of CRITICAL_ENTRIES) {
    const srcPath = path.join(ROOT_DIR, item.src);
    if (!fs.existsSync(srcPath)) {
      console.log(`  - Skipped missing: ${item.src}`);
      continue;
    }
    const raw = fs.readFileSync(srcPath);
    const bytes = new Uint8Array(raw);
    const hash = sha256(bytes);
    filesMap[item.dest] = bytes;

    let recordCount = 0;
    if (item.src.endsWith('.json')) {
      try {
        const parsed = JSON.parse(raw.toString('utf-8'));
        recordCount = Array.isArray(parsed)
          ? parsed.length
          : parsed && typeof parsed === 'object'
            ? Object.keys(parsed).length
            : 0;
      } catch {}
    }

    manifest.files[item.dest] = {
      sizeBytes: bytes.byteLength,
      sha256: hash,
      records: recordCount
    };
    manifest.totalItems += recordCount;
    console.log(`  ✓ Packaged ${item.dest} (${bytes.byteLength} bytes, ${recordCount} records)`);
  }

  filesMap['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  filesMap['README_AR.txt'] = strToU8(
    `SHAHA ONE | شها ون — نسخة احتياطية منظّمة (.shaha.zip)\nتاريخ الإنشاء: ${manifest.exportedAt}\nجميع الملفات موثقة ببصمات SHA-256 في manifest.json.\n`
  );

  const zipped = zipSync(filesMap, { level: 6 });
  fs.writeFileSync(archivePath, Buffer.from(zipped));
  console.log(`[Backup] Complete! Archive size: ${zipped.byteLength} bytes, records: ${manifest.totalItems}`);
  return archivePath;
}

export function verifyBackup(targetPath) {
  if (!fs.existsSync(targetPath)) {
    console.error(`[Verify Error] Archive not found: ${targetPath}`);
    return false;
  }

  const bytes = new Uint8Array(fs.readFileSync(targetPath));
  const unzipped = unzipSync(bytes);
  if (!unzipped['manifest.json']) {
    console.error(`[Verify Error] manifest.json missing inside ${targetPath}`);
    return false;
  }

  const manifest = JSON.parse(strFromU8(unzipped['manifest.json']));
  let allValid = true;
  console.log(`[Verify] Verifying ${manifest.format} archive (${manifest.exportedAt})...`);

  for (const [entryPath, meta] of Object.entries(manifest.files || {})) {
    const entryBytes = unzipped[entryPath];
    if (!entryBytes) {
      console.error(`  ✗ Missing file: ${entryPath}`);
      allValid = false;
      continue;
    }
    const actualHash = sha256(entryBytes);
    if (actualHash !== meta.sha256) {
      console.error(`  ✗ SHA-256 mismatch on ${entryPath}`);
      allValid = false;
    } else {
      console.log(`  ✓ Verified ${entryPath} (SHA256: ${actualHash.slice(0, 12)}...)`);
    }
  }

  if (allValid) {
    console.log(`[Verify] 100% integrity verified.`);
  }
  return allValid;
}

export function listBackups() {
  if (!fs.existsSync(BACKUPS_DIR)) {
    console.log('[List] No backups found.');
    return [];
  }
  const entries = fs
    .readdirSync(BACKUPS_DIR)
    .filter(name => name.endsWith('.shaha.zip'))
    .sort()
    .reverse();

  console.log(`[List] Found ${entries.length} .shaha.zip archive(s):`);
  entries.forEach(name => console.log(`  - ${name}`));
  return entries;
}

const cmd = process.argv[2] || 'export';
if (cmd === 'export') {
  createBackup();
} else if (cmd === 'verify') {
  const target = process.argv[3] || listBackups()[0];
  if (target) {
    const ok = verifyBackup(path.isAbsolute(target) ? target : path.join(BACKUPS_DIR, target));
    if (!ok) process.exit(1);
  } else {
    console.error('No .shaha.zip backup archive found to verify.');
    process.exit(1);
  }
} else if (cmd === 'list') {
  listBackups();
}
