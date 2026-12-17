import {
  auditEvent,
  type AuditTarget,
  type Eligibility,
} from "@/lib/db/schema";
import type { Tx } from "./db";

/*
 * Audit events (TDD §4.1 audit_event, §7.2). Written in the same transaction
 * as the mutation they describe. `changes` holds allowlisted, non-personal
 * data only: changed field names, eligibility before/after and a reason code.
 * Never names, QR tokens, passwords or free text.
 */

export type AuditEntry =
  | {
      action: "BENEFICIARY_CREATED";
      targetType: "BENEFICIARY";
      changes: { fields: ["fullName"] };
    }
  | {
      action: "BENEFICIARY_UPDATED";
      targetType: "BENEFICIARY";
      changes: { fields: ["fullName"] };
    }
  | {
      action: "CAMPAIGN_CREATED" | "CAMPAIGN_UPDATED";
      targetType: "CAMPAIGN";
      changes: { fields: Array<"name" | "scheduledAt"> };
    }
  | {
      action: "ENROLLMENT_CREATED";
      targetType: "ENROLLMENT";
      changes: { beneficiaryId: string; campaignId: string };
    }
  | {
      action: "ELIGIBILITY_DECIDED";
      targetType: "ENROLLMENT";
      changes: {
        from: Eligibility;
        to: Eligibility;
        reason: "INITIAL_ASSESSMENT" | "REASSESSMENT";
      };
    }
  | {
      action: "RECEIPT_RECORDED";
      targetType: "RECEIPT";
      changes: { enrollmentId: string };
    };

export async function writeAudit(
  tx: Tx,
  actorId: string,
  targetId: string,
  entry: AuditEntry,
) {
  await tx.insert(auditEvent).values({
    userId: actorId,
    action: entry.action,
    targetType: entry.targetType satisfies AuditTarget,
    targetId,
    changes: entry.changes,
  });
}
