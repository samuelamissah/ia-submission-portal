import nodemailer, { type Transporter } from "nodemailer";
import { getServerEnv } from "./env";

export interface ConfirmationEmailData {
  fullName: string;
  studentId: string;
  course: string;
  studentCategory: string;
  reference: string;
  submittedAt: Date;
  originalFilename: string;
  categoryLabel: string;
  /** Reference of the earlier submission this one replaces, if any. */
  replacesReference?: string;
  /** Received after the deadline. */
  late?: boolean;
}

let transporter: Transporter | null = null;

function getTransport(): Transporter {
  if (transporter) return transporter;
  const env = getServerEnv();
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE, // true for 465, false for 587/STARTTLS
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    pool: true,
    maxConnections: 3,
    // Never let a slow mail server hold a student's request open.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transporter;
}

export function buildEmailSubject(course: string, reference?: string): string {
  // A specific, unique subject reads as a transactional receipt, not bulk mail.
  return reference
    ? `IA submission received: ${reference} (${course})`
    : `IA submission received (${course})`;
}

function formatSubmittedAt(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

/** Escape user-provided values before interpolating into HTML. */
function esc(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Plain, text-first receipt. Spam filters favour simple layouts with a
 * matching plain-text part, no remote images, no link shorteners and a
 * real reply address — so this deliberately avoids heavy styling.
 */
export function renderConfirmationEmail(data: ConfirmationEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = buildEmailSubject(data.course, data.reference);
  const submitted = `${formatSubmittedAt(data.submittedAt)} GMT`;
  const category =
    data.studentCategory === "PfD" ? "Post First Degree (PfD)" : "Regular Student";

  const rows: Array<[string, string]> = [
    ["Reference", data.reference],
    ["Name", data.fullName],
    ["Student ID", data.studentId],
    ["Course", data.course],
    ["Category", category],
    ["Document", data.originalFilename],
    ["Received", submitted],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px 8px 0;color:#6a6d71;font-size:14px;vertical-align:top;white-space:nowrap;">${esc(
          label,
        )}</td><td style="padding:8px 0;color:#202122;font-size:14px;font-weight:600;">${esc(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#ffffff;font-family:'Open Sans',Arial,Helvetica,sans-serif;color:#323335;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:24px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border:1px solid #e2e7ef;">
            <tr>
              <td style="background:#072a52;padding:16px 24px;color:#ffffff;font-size:16px;font-weight:700;">
                University of Ghana &middot; Faculty of Law
                <div style="font-size:13px;font-weight:400;color:#dce5f0;margin-top:2px;">IA Submission Portal</div>
              </td>
            </tr>
            <tr><td style="height:4px;background:#f8c949;font-size:0;line-height:0;">&nbsp;</td></tr>
            <tr>
              <td style="padding:24px;">
                <p style="margin:0 0 12px;font-size:15px;">Dear ${esc(data.fullName)},</p>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
                  Your Interim Assessment (IA) for <strong>${esc(data.course)}</strong> has been received.
                  Please keep your reference number: <strong>${esc(data.reference)}</strong>.
                </p>
                ${
                  data.late
                    ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;"><strong>This submission was received after the deadline and is marked as late.</strong></p>`
                    : ""
                }
                ${
                  data.replacesReference
                    ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;">This replaces your earlier submission <strong>${esc(
                        data.replacesReference,
                      )}</strong>, which will no longer be marked.</p>`
                    : ""
                }
                <table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #e2e7ef;border-bottom:1px solid #e2e7ef;margin:0 0 16px;">
                  ${rowsHtml}
                </table>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#4b4d50;">
                  Your document is not attached to this email. If any detail above is wrong, reply to this
                  email or contact the Assignments Office and quote your reference.
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#4b4d50;">
                  Faculty of Law, University of Ghana
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Dear ${data.fullName},`,
    ``,
    `Your Interim Assessment (IA) for ${data.course} has been received.`,
    `Please keep your reference number: ${data.reference}`,
    ...(data.late ? [``, `This submission was received after the deadline and is marked as late.`] : []),
    ...(data.replacesReference
      ? [``, `This replaces your earlier submission ${data.replacesReference}, which will no longer be marked.`]
      : []),
    ``,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ``,
    `Your document is not attached to this email. If any detail above is wrong,`,
    `reply to this email or contact the Assignments Office and quote your reference.`,
    ``,
    `Faculty of Law, University of Ghana`,
  ].join("\n");

  return { subject, html, text };
}

export interface SendResult {
  messageId: string;
}

/** Send the confirmation email. Throws on failure so the caller can log it. */
export async function sendConfirmationEmail(
  to: string,
  data: ConfirmationEmailData,
): Promise<SendResult> {
  const env = getServerEnv();
  const { subject, html, text } = renderConfirmationEmail(data);
  const info = await getTransport().sendMail({
    from: { name: env.SMTP_FROM_NAME, address: env.SMTP_FROM_EMAIL },
    // A real, monitored reply address helps reputation ("no-reply" senders score worse).
    replyTo: env.SMTP_REPLY_TO || env.SMTP_FROM_EMAIL,
    to,
    subject,
    html,
    text,
    headers: {
      // Marks the message as an automatic transactional receipt and stops
      // out-of-office auto-replies bouncing back.
      "Auto-Submitted": "auto-generated",
      "X-Auto-Response-Suppress": "OOF, AutoReply",
    },
  });
  return { messageId: info.messageId };
}

export interface ReplacementNoticeData {
  fullName: string;
  course: string;
  oldReference: string;
  newReference: string;
  replacedAt: Date;
}

/**
 * Sent to the address on a replaced submission when the replacement used a
 * different email, so the student always learns their work was replaced.
 */
export async function sendReplacementNotice(to: string, data: ReplacementNoticeData): Promise<void> {
  const env = getServerEnv();
  const when = `${formatSubmittedAt(data.replacedAt)} GMT`;
  const subject = `IA submission replaced: ${data.oldReference} (${data.course})`;
  const lines = [
    `Dear ${data.fullName},`,
    ``,
    `Your IA submission ${data.oldReference} for ${data.course} was replaced on ${when}`,
    `by a new submission, ${data.newReference}, made with your student ID.`,
    `The new submission will be marked instead.`,
    ``,
    `If you did not make this change, reply to this email or contact the`,
    `Assignments Office immediately and quote both references.`,
    ``,
    `Faculty of Law, University of Ghana`,
  ];
  const html = `<!doctype html><html lang="en"><body style="font-family:'Open Sans',Arial,Helvetica,sans-serif;color:#323335;font-size:14px;line-height:1.6;padding:24px;">${lines
    .map((l) => (l ? `<p style="margin:0 0 4px;">${esc(l)}</p>` : `<p style="margin:0 0 8px;">&nbsp;</p>`))
    .join("")}</body></html>`;
  await getTransport().sendMail({
    from: { name: env.SMTP_FROM_NAME, address: env.SMTP_FROM_EMAIL },
    replyTo: env.SMTP_REPLY_TO || env.SMTP_FROM_EMAIL,
    to,
    subject,
    text: lines.join("\n"),
    html,
    headers: { "Auto-Submitted": "auto-generated", "X-Auto-Response-Suppress": "OOF, AutoReply" },
  });
}

/** Verify SMTP connectivity (used by a health check / settings page). */
export async function verifySmtp(): Promise<{ ok: boolean; error?: string }> {
  try {
    await getTransport().verify();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "SMTP verification failed" };
  }
}
