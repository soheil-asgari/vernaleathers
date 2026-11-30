"use client";

import { useState } from "react";

export interface AuditLogRow {
  id: string;
  adminName: string;
  action: string;
  entity: string;
  entityId: string;
  at: string;
  diff: string | null;
}

/** Expandable AuditLog viewer (last 100 entries). */
export function AuditLogViewer({ logs, total }: { logs: AuditLogRow[]; total: string }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="rounded-xl border border-elevated bg-surface">
      {logs.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted">فعالیتی ثبت نشده است.</p>
      ) : (
        <ul className="divide-y divide-elevated">
          {logs.map((l) => (
            <li key={l.id}>
              <button
                onClick={() => setOpenId(openId === l.id ? null : l.id)}
                aria-expanded={openId === l.id}
                className="flex w-full flex-wrap items-center gap-2 p-3 text-left text-xs hover:bg-elevated/30"
              >
                <span className="text-gold">{l.adminName}</span>
                <span className="rounded bg-elevated px-2 py-0.5 text-foreground">{l.action}</span>
                <span className="text-muted">{l.entity}</span>
                <span dir="ltr" className="text-muted">{l.entityId.slice(0, 16)}…</span>
                <span className="mr-auto text-muted">{l.at}</span>
              </button>
              {openId === l.id && l.diff && (
                <pre
                  dir="ltr"
                  className="max-h-64 overflow-auto border-t border-elevated bg-background/60 p-3 text-[11px] leading-5 text-muted"
                >
                  {formatDiff(l.diff)}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-elevated p-2 text-center text-[11px] text-muted">
        نمایش {total} رویداد اخیر
      </p>
    </div>
  );
}

function formatDiff(diff: string): string {
  try {
    return JSON.stringify(JSON.parse(diff), null, 2);
  } catch {
    return diff;
  }
}
