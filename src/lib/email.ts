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
  });
  return transporter;
}

export function buildEmailSubject(course: string): string {
  return `IA Submission Successful – ${course}`;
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

export function renderConfirmationEmail(data: ConfirmationEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = buildEmailSubject(data.course);
  const submitted = formatSubmittedAt(data.submittedAt);
  const extraNote = (() => {
    try {
      const note = getServerEnv().ADMIN_NOTIFICATION_EMAIL;
      return note ? true : false;
    } catch {
      return false;
    }
  })();

  const rows: Array<[string, string]> = [
    ["Full name", data.fullName],
    ["Student ID", data.studentId],
    ["Course", data.course],
    ["Student category", data.studentCategory === "PfD" ? "Post First Degree (PfD)" : "Regular Student"],
    ["Submission reference", data.reference],
    ["Date & time", `${submitted} (UTC)`],
    ["Document received", data.originalFilename],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:12px 20px;border-bottom:1px solid #eef1f6;color:#5b6b82;font-size:13px;width:210px;vertical-align:top;">${esc(
            label,
          )}</td>
          <td style="padding:12px 20px;border-bottom:1px solid #eef1f6;color:#0f2545;font-size:14px;font-weight:600;">${esc(
            value,
          )}</td>
        </tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f6fa;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(15,37,69,0.08);">
            <tr>
              <td style="background:#0f2545;padding:28px 32px;">
                <div style="color:#c9a227;font-size:12px;letter-spacing:2.5px;text-transform:uppercase;font-weight:700;">IA Submission Portal</div>
                <div style="color:#ffffff;font-size:20px;font-weight:700;margin-top:8px;">Submission confirmed</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px;">
                <p style="margin:0 0 12px;color:#22364f;font-size:15px;line-height:1.6;">Dear ${esc(
                  data.fullName,
                )},</p>
                <p style="margin:0 0 20px;color:#42546b;font-size:14px;line-height:1.7;">
                  We confirm that your Individual Assignment (IA) document has been
                  <strong style="color:#0f2545;">successfully received</strong> and securely stored.
                  Please keep the submission reference below for your records.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e6eaf1;border-radius:10px;overflow:hidden;">
                  ${rowsHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 28px;">
                <div style="background:#fbf7ea;border:1px solid #efe3bd;border-radius:10px;padding:16px 20px;">
                  <div style="color:#8a6d12;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Submission reference</div>
                  <div style="color:#0f2545;font-size:22px;font-weight:800;letter-spacing:1px;margin-top:6px;">${esc(
                    data.reference,
                  )}</div>
                </div>
                <p style="margin:18px 0 0;color:#8290a3;font-size:12px;line-height:1.6;">
                  ${
                    extraNote
                      ? "A copy of this confirmation has been recorded by the course administration. "
                      : ""
                  }For security, the submitted document is <strong>not</strong> attached to this email.
                  If you did not make this submission, please contact the course administrator immediately.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background:#0f2545;padding:18px 32px;">
                <div style="color:#93a3ba;font-size:12px;line-height:1.6;">
                  This is an automated message from the IA Submission Management Portal. Please do not reply to this email.
                </div>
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
    `Your Individual Assignment (IA) document has been successfully received and securely stored.`,
    ``,
    `Full name: ${data.fullName}`,
    `Student ID: ${data.studentId}`,
    `Course: ${data.course}`,
    `Student category: ${data.studentCategory}`,
    `Submission reference: ${data.reference}`,
    `Date & time: ${submitted} (UTC)`,
    `Document received: ${data.originalFilename}`,
    ``,
    `For security, the document is not attached to this email.`,
    `This is an automated message; please do not reply.`,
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
    from: `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`,
    to,
    subject,
    html,
    text,
  });
  return { messageId: info.messageId };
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
