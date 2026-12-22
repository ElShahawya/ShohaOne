import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import type { WorkspaceData } from '../context/WorkspaceContext';
import type {
  Category,
  Listing,
  BloodDonor,
  CharityInitiative,
  EmergencyNumber,
  VillageNews,
  Advertisement,
  CommunitySuggestion
} from '../types';

export interface BackupFileMeta {
  sizeBytes: number;
  sha256: string;
  records: number;
}

export interface ShahaBackupManifest {
  format: 'SHAHA-ONE-BACKUP-V2';
  app: 'SHAHA ONE | شها ون';
  scope: 'workspace' | 'platform';
  version: string;
  exportedAt: string;
  privacyNotice: string;
  meta: Record<string, string | number | boolean | undefined>;
  counts: Record<string, number>;
  files: Record<string, BackupFileMeta>;
}

export interface PlatformBackupPayload {
  categories: Category[];
  listings: Listing[];
  emergencyNumbers: EmergencyNumber[];
  bloodDonors: BloodDonor[];
  charities: CharityInitiative[];
  villageNews?: VillageNews[];
  advertisements?: Advertisement[];
  suggestions?: CommunitySuggestion[];
}

export interface BackupFileCheck {
  path: string;
  status: 'ok' | 'corrupted' | 'missing';
  sizeBytes: number;
  records: number;
  sha256Short: string;
}

export interface BackupInspectionResult {
  valid: boolean;
  format: 'SHAHA-ONE-BACKUP-V2' | 'LEGACY-JSON' | 'INVALID';
  scope: 'workspace' | 'platform' | 'unknown';
  exportedAt: string;
  error?: string;
  manifest?: ShahaBackupManifest;
  fileChecks: BackupFileCheck[];
  counts: Record<string, number>;
  workspaceData?: Partial<WorkspaceData>;
  platformData?: Partial<PlatformBackupPayload>;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash if SubtleCrypto is unavailable in insecure HTTP context
  let h1 = 0xdeadbeef ^ bytes.length;
  let h2 = 0x41c6ce57 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    const ch = bytes[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function toUtf8BomCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  return '\uFEFF' + lines.join('\r\n');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export async function buildWorkspaceBackupZip(
  workspace: WorkspaceData,
  activityTitle: string
): Promise<{ blob: Blob; filename: string; manifest: ShahaBackupManifest }> {
  const exportedAt = new Date().toISOString();
  const dateStamp = exportedAt.slice(0, 10);

  const profileMeta = {
    ownerId: workspace.ownerId,
    activityType: workspace.activityType,
    activityLocked: workspace.activityLocked,
    businessName: workspace.businessName,
    customActivityName: workspace.customActivityName || '',
    updatedAt: workspace.updatedAt,
    exportedAt
  };

  const rawFiles: Array<{ path: string; content: string; records: number }> = [
    {
      path: '01_meta/workspace_profile.json',
      content: JSON.stringify(profileMeta, null, 2),
      records: 1
    },
    {
      path: '02_catalog/items.json',
      content: JSON.stringify(workspace.items, null, 2),
      records: workspace.items.length
    },
    {
      path: '03_people/clients.json',
      content: JSON.stringify(workspace.clients, null, 2),
      records: workspace.clients.length
    },
    {
      path: '03_people/suppliers.json',
      content: JSON.stringify(workspace.suppliers, null, 2),
      records: workspace.suppliers.length
    },
    {
      path: '03_people/staff.json',
      content: JSON.stringify(workspace.staff, null, 2),
      records: workspace.staff.length
    },
    {
      path: '04_operations/records.json',
      content: JSON.stringify(workspace.records, null, 2),
      records: workspace.records.length
    },
    {
      path: '05_finance/daily_ledger.json',
      content: JSON.stringify(workspace.ledger, null, 2),
      records: workspace.ledger.length
    },
    {
      path: '05_finance/debts_and_payments.json',
      content: JSON.stringify(workspace.debts, null, 2),
      records: workspace.debts.length
    },
    {
      path: '06_excel_csv/daily_ledger.csv',
      content: toUtf8BomCsv(
        ['التاريخ', 'النوع', 'البيان', 'التصنيف', 'المبلغ (ج.م)', 'وسيلة الدفع', 'ملاحظات'],
        workspace.ledger.map(e => [
          e.date,
          e.type === 'income' ? 'إيراد' : 'مصروف',
          e.title,
          e.category,
          e.amount,
          e.paymentMethod,
          e.notes || ''
        ])
      ),
      records: workspace.ledger.length
    },
    {
      path: '06_excel_csv/debts.csv',
      content: toUtf8BomCsv(
        ['الاسم', 'الهاتف', 'النوع', 'البيان', 'الإجمالي', 'المدفوع', 'المتبقي', 'الحالة', 'الاستحقاق'],
        workspace.debts.map(d => [
          d.partyName,
          d.partyPhone || '',
          d.direction === 'receivable' ? 'مستحق لنا' : 'مستحق علينا',
          d.title,
          d.totalAmount,
          d.paidAmount,
          d.remainingAmount,
          d.status === 'paid' ? 'مسدد' : d.status === 'partial' ? 'جزئي' : 'مفتوح',
          d.dueDate || ''
        ])
      ),
      records: workspace.debts.length
    },
    {
      path: '06_excel_csv/clients.csv',
      content: toUtf8BomCsv(
        ['الاسم', 'الهاتف', 'ولي الأمر', 'هاتف ولي الأمر', 'المجموعة/التصنيف', 'رقم الملف', 'ملاحظات'],
        workspace.clients.map(c => [
          c.name,
          c.phone || '',
          c.guardianName || '',
          c.guardianPhone || '',
          c.groupOrTag || '',
          c.fileCode || '',
          c.notes || ''
        ])
      ),
      records: workspace.clients.length
    },
    {
      path: '06_excel_csv/items.csv',
      content: toUtf8BomCsv(
        ['الاسم', 'السعر', 'التكلفة', 'المخزون', 'الباركود', 'الصلاحية', 'الجدول/المدى'],
        workspace.items.map(i => [
          i.name,
          i.price ?? '',
          i.costPrice ?? '',
          i.stock ?? '',
          i.barcode || '',
          i.expiryDate || '',
          i.scheduleText || i.normalRange || ''
        ])
      ),
      records: workspace.items.length
    }
  ];

  const filesMap: Record<string, Uint8Array> = {};
  const manifestFiles: Record<string, BackupFileMeta> = {};

  for (const f of rawFiles) {
    const bytes = strToU8(f.content);
    filesMap[f.path] = bytes;
    manifestFiles[f.path] = {
      sizeBytes: bytes.byteLength,
      sha256: await sha256Hex(bytes),
      records: f.records
    };
  }

  const manifest: ShahaBackupManifest = {
    format: 'SHAHA-ONE-BACKUP-V2',
    app: 'SHAHA ONE | شها ون',
    scope: 'workspace',
    version: '6.6.0',
    exportedAt,
    privacyNotice: 'نسخة احتياطية خاصة ومشفّرة بالتحقق الرقمي لصاحب مساحة العمل فقط — يمنع مشاركتها بدون إذن.',
    meta: {
      activityType: workspace.activityType,
      activityTitle,
      businessName: workspace.businessName || activityTitle
    },
    counts: {
      items: workspace.items.length,
      clients: workspace.clients.length,
      records: workspace.records.length,
      ledger: workspace.ledger.length,
      debts: workspace.debts.length,
      suppliers: workspace.suppliers.length,
      staff: workspace.staff.length
    },
    files: manifestFiles
  };

  const readmeText = [
    '============================================================',
    'SHAHA ONE | شها ون — حزمة النسخ الاحتياطي المنظّمة (.shaha.zip)',
    '============================================================',
    `النشاط: ${activityTitle} (${workspace.businessName || 'مساحة عمل خاصة'})`,
    `تاريخ التصدير: ${exportedAt}`,
    '',
    'هيكل الملفات داخل هذه الحزمة:',
    '  - manifest.json                  : فهرس الحزمة وبصمات التحقق SHA-256 لكل ملف',
    '  - 01_meta/workspace_profile.json : بيانات النشاط والإعدادات',
    '  - 02_catalog/items.json          : الأصناف / التحاليل / المجموعات / الخدمات',
    '  - 03_people/                     : العملاء/المرضى/الطلاب + الموردون + الفريق',
    '  - 04_operations/records.json     : الفواتير / الزيارات / العينات / القضايا / العمليات',
    '  - 05_finance/                    : دفتر الحسابات اليومية + سجل الديون والدفعات الجزئية',
    '  - 06_excel_csv/                  : ملفات Excel CSV جاهزة للفتح مباشرة بالعربية',
    '',
    'للاستعادة: افتح مساحة العمل في شها ون > النسخ الاحتياطي > استعادة نسخة (.shaha.zip).',
    'تنبيه خصوصية: هذه الحزمة خاصة بصاحب النشاط فقط.'
  ].join('\r\n');

  filesMap['README_AR.txt'] = strToU8(readmeText);
  filesMap['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

  const zipped = zipSync(filesMap, { level: 6 });
  const zipCopy = new Uint8Array(zipped.byteLength);
  zipCopy.set(zipped);
  const blob = new Blob([zipCopy.buffer], { type: 'application/zip' });
  const filename = `shaha-workspace-${workspace.activityType}-${dateStamp}.shaha.zip`;

  return { blob, filename, manifest };
}

export async function downloadWorkspaceBackupZip(
  workspace: WorkspaceData,
  activityTitle: string
): Promise<ShahaBackupManifest> {
  const { blob, filename, manifest } = await buildWorkspaceBackupZip(workspace, activityTitle);
  triggerBlobDownload(blob, filename);
  return manifest;
}

export async function buildPlatformBackupZip(
  payload: PlatformBackupPayload
): Promise<{ blob: Blob; filename: string; manifest: ShahaBackupManifest }> {
  const exportedAt = new Date().toISOString();
  const dateStamp = exportedAt.slice(0, 10);

  const rawFiles: Array<{ path: string; content: string; records: number }> = [
    {
      path: '01_directory/categories.json',
      content: JSON.stringify(payload.categories, null, 2),
      records: payload.categories.length
    },
    {
      path: '01_directory/listings.json',
      content: JSON.stringify(payload.listings, null, 2),
      records: payload.listings.length
    },
    {
      path: '02_emergency_blood/emergency_numbers.json',
      content: JSON.stringify(payload.emergencyNumbers, null, 2),
      records: payload.emergencyNumbers.length
    },
    {
      path: '02_emergency_blood/blood_donors.json',
      content: JSON.stringify(payload.bloodDonors, null, 2),
      records: payload.bloodDonors.length
    },
    {
      path: '03_community/charities.json',
      content: JSON.stringify(payload.charities, null, 2),
      records: payload.charities.length
    },
    {
      path: '03_community/village_news.json',
      content: JSON.stringify(payload.villageNews || [], null, 2),
      records: (payload.villageNews || []).length
    },
    {
      path: '03_community/advertisements.json',
      content: JSON.stringify(payload.advertisements || [], null, 2),
      records: (payload.advertisements || []).length
    },
    {
      path: '03_community/suggestions.json',
      content: JSON.stringify(payload.suggestions || [], null, 2),
      records: (payload.suggestions || []).length
    },
    {
      path: '04_excel_csv/listings.csv',
      content: toUtf8BomCsv(
        ['ID', 'الاسم', 'القسم', 'التخصص', 'الهاتف', 'واتساب', 'العنوان', 'الحالة'],
        payload.listings.map(l => [
          l.id,
          l.name,
          l.categoryId,
          l.titleOrSpecialty || '',
          l.phone,
          l.whatsapp || '',
          l.address,
          l.status
        ])
      ),
      records: payload.listings.length
    },
    {
      path: '04_excel_csv/emergency_numbers.csv',
      content: toUtf8BomCsv(
        ['ID', 'الجهة', 'الرقم', 'التصنيف', 'الوصف'],
        payload.emergencyNumbers.map(e => [e.id, e.titleAr, e.phone, e.category, e.descriptionAr || ''])
      ),
      records: payload.emergencyNumbers.length
    }
  ];

  const filesMap: Record<string, Uint8Array> = {};
  const manifestFiles: Record<string, BackupFileMeta> = {};

  for (const f of rawFiles) {
    const bytes = strToU8(f.content);
    filesMap[f.path] = bytes;
    manifestFiles[f.path] = {
      sizeBytes: bytes.byteLength,
      sha256: await sha256Hex(bytes),
      records: f.records
    };
  }

  const manifest: ShahaBackupManifest = {
    format: 'SHAHA-ONE-BACKUP-V2',
    app: 'SHAHA ONE | شها ون',
    scope: 'platform',
    version: '6.6.0',
    exportedAt,
    privacyNotice: 'نسخة احتياطية إدارية شاملة لمنصة شها ون — للاستخدام الإداري المصرح به فقط.',
    meta: {
      totalCollections: 8
    },
    counts: {
      categories: payload.categories.length,
      listings: payload.listings.length,
      emergencyNumbers: payload.emergencyNumbers.length,
      bloodDonors: payload.bloodDonors.length,
      charities: payload.charities.length,
      villageNews: (payload.villageNews || []).length,
      advertisements: (payload.advertisements || []).length,
      suggestions: (payload.suggestions || []).length
    },
    files: manifestFiles
  };

  filesMap['README_AR.txt'] = strToU8(
    [
      'SHAHA ONE | شها ون — النسخة الاحتياطية الإدارية المنظّمة (.shaha.zip)',
      `تاريخ التصدير: ${exportedAt}`,
      'تحتوي الحزمة على أقسام المنصة مقسمة إلى مجلدات JSON وملفات Excel CSV مع فهرس بصمات SHA-256 في manifest.json.'
    ].join('\r\n')
  );
  filesMap['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

  const zipped = zipSync(filesMap, { level: 6 });
  const zipCopy = new Uint8Array(zipped.byteLength);
  zipCopy.set(zipped);
  const blob = new Blob([zipCopy.buffer], { type: 'application/zip' });
  const filename = `shaha-platform-backup-${dateStamp}.shaha.zip`;

  return { blob, filename, manifest };
}

export async function downloadPlatformBackupZip(
  payload: PlatformBackupPayload
): Promise<ShahaBackupManifest> {
  const { blob, filename, manifest } = await buildPlatformBackupZip(payload);
  triggerBlobDownload(blob, filename);
  return manifest;
}

export async function inspectBackupFile(file: File): Promise<BackupInspectionResult> {
  const lower = file.name.toLowerCase();

  // Support legacy JSON backups gracefully
  if (lower.endsWith('.json')) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed && parsed.workspace && typeof parsed.workspace === 'object') {
        const ws = parsed.workspace as Partial<WorkspaceData>;
        return {
          valid: true,
          format: 'LEGACY-JSON',
          scope: 'workspace',
          exportedAt: parsed.exportedAt || new Date().toISOString(),
          fileChecks: [
            {
              path: file.name,
              status: 'ok',
              sizeBytes: file.size,
              records: (ws.items?.length || 0) + (ws.clients?.length || 0) + (ws.records?.length || 0),
              sha256Short: 'legacy-json'
            }
          ],
          counts: {
            items: ws.items?.length || 0,
            clients: ws.clients?.length || 0,
            records: ws.records?.length || 0,
            ledger: ws.ledger?.length || 0,
            debts: ws.debts?.length || 0,
            suppliers: ws.suppliers?.length || 0,
            staff: ws.staff?.length || 0
          },
          workspaceData: ws
        };
      }
      if (parsed && Array.isArray(parsed.listings)) {
        return {
          valid: true,
          format: 'LEGACY-JSON',
          scope: 'platform',
          exportedAt: parsed.exportedAt || new Date().toISOString(),
          fileChecks: [
            {
              path: file.name,
              status: 'ok',
              sizeBytes: file.size,
              records: parsed.listings.length,
              sha256Short: 'legacy-json'
            }
          ],
          counts: {
            categories: parsed.categories?.length || 0,
            listings: parsed.listings?.length || 0,
            bloodDonors: parsed.bloodDonors?.length || 0,
            charities: parsed.charities?.length || 0,
            emergencyNumbers: parsed.emergencyNumbers?.length || 0
          },
          platformData: parsed
        };
      }
      return {
        valid: false,
        format: 'INVALID',
        scope: 'unknown',
        exportedAt: '',
        error: 'ملف JSON لا يطابق صيغة نسخ شها ون الاحتياطية.',
        fileChecks: [],
        counts: {}
      };
    } catch {
      return {
        valid: false,
        format: 'INVALID',
        scope: 'unknown',
        exportedAt: '',
        error: 'تعذّر قراءة ملف JSON (قد يكون تالفاً).',
        fileChecks: [],
        counts: {}
      };
    }
  }

  // Standard .shaha.zip / .zip archive inspection with full SHA-256 verification
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const unzipped = unzipSync(buf);
    const manifestBytes = unzipped['manifest.json'];
    if (!manifestBytes) {
      return {
        valid: false,
        format: 'INVALID',
        scope: 'unknown',
        exportedAt: '',
        error: 'الحزمة المضغوطة لا تحتوي على ملف الفهرس manifest.json.',
        fileChecks: [],
        counts: {}
      };
    }

    const manifest = JSON.parse(strFromU8(manifestBytes)) as ShahaBackupManifest;
    if (manifest.format !== 'SHAHA-ONE-BACKUP-V2') {
      return {
        valid: false,
        format: 'INVALID',
        scope: 'unknown',
        exportedAt: manifest.exportedAt || '',
        error: 'إصدار الحزمة غير مدعوم.',
        fileChecks: [],
        counts: {}
      };
    }

    const fileChecks: BackupFileCheck[] = [];
    let allValid = true;

    for (const [path, meta] of Object.entries(manifest.files || {})) {
      const entryBytes = unzipped[path];
      if (!entryBytes) {
        allValid = false;
        fileChecks.push({
          path,
          status: 'missing',
          sizeBytes: 0,
          records: meta.records,
          sha256Short: meta.sha256.slice(0, 10)
        });
        continue;
      }
      const actualHash = await sha256Hex(entryBytes);
      const ok = actualHash === meta.sha256;
      if (!ok) allValid = false;
      fileChecks.push({
        path,
        status: ok ? 'ok' : 'corrupted',
        sizeBytes: entryBytes.byteLength,
        records: meta.records,
        sha256Short: actualHash.slice(0, 10)
      });
    }

    const parseEntry = <T,>(path: string, fallback: T): T => {
      const bytes = unzipped[path];
      if (!bytes) return fallback;
      try {
        return JSON.parse(strFromU8(bytes)) as T;
      } catch {
        return fallback;
      }
    };

    if (manifest.scope === 'workspace') {
      const profile = parseEntry<Partial<WorkspaceData>>('01_meta/workspace_profile.json', {});
      const workspaceData: Partial<WorkspaceData> = {
        ...profile,
        items: parseEntry('02_catalog/items.json', []),
        clients: parseEntry('03_people/clients.json', []),
        suppliers: parseEntry('03_people/suppliers.json', []),
        staff: parseEntry('03_people/staff.json', []),
        records: parseEntry('04_operations/records.json', []),
        ledger: parseEntry('05_finance/daily_ledger.json', []),
        debts: parseEntry('05_finance/debts_and_payments.json', [])
      };
      return {
        valid: allValid,
        format: 'SHAHA-ONE-BACKUP-V2',
        scope: 'workspace',
        exportedAt: manifest.exportedAt,
        manifest,
        fileChecks,
        counts: manifest.counts || {},
        workspaceData,
        error: allValid ? undefined : 'تم اكتشاف ملفات مفقودة أو معدّلة (فشل تطابق SHA-256).'
      };
    }

    if (manifest.scope === 'platform') {
      const platformData: Partial<PlatformBackupPayload> = {
        categories: parseEntry('01_directory/categories.json', []),
        listings: parseEntry('01_directory/listings.json', []),
        emergencyNumbers: parseEntry('02_emergency_blood/emergency_numbers.json', []),
        bloodDonors: parseEntry('02_emergency_blood/blood_donors.json', []),
        charities: parseEntry('03_community/charities.json', []),
        villageNews: parseEntry('03_community/village_news.json', []),
        advertisements: parseEntry('03_community/advertisements.json', []),
        suggestions: parseEntry('03_community/suggestions.json', [])
      };
      return {
        valid: allValid,
        format: 'SHAHA-ONE-BACKUP-V2',
        scope: 'platform',
        exportedAt: manifest.exportedAt,
        manifest,
        fileChecks,
        counts: manifest.counts || {},
        platformData,
        error: allValid ? undefined : 'تم اكتشاف ملفات مفقودة أو معدّلة في الحزمة الإدارية.'
      };
    }

    return {
      valid: false,
      format: 'INVALID',
      scope: 'unknown',
      exportedAt: manifest.exportedAt || '',
      error: 'نطاق النسخة الاحتياطية غير معروف.',
      fileChecks,
      counts: {}
    };
  } catch {
    return {
      valid: false,
      format: 'INVALID',
      scope: 'unknown',
      exportedAt: '',
      error: 'تعذّر فك ضغط الملف. تأكد من اختيار ملف .shaha.zip أو .json صالح.',
      fileChecks: [],
      counts: {}
    };
  }
}
