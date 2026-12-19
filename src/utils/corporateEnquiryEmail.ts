// Emails for the corporate enquiry form: the automatic acknowledgement to the sender and the notification to the team.

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const APP_NAME = 'Mental Swasthya';

// Automatic reply to a corporate enquiry. Contact person and company come from the enquiry form;
// the signature comes from the environment (CORPORATE_REPLY_NAME / _TITLE / _PHONE) and any line left empty is skipped.
export const buildAcknowledgement = (e: { name: string; company: string }, _supportEmail?: string) => {
  const signerName = process.env.CORPORATE_REPLY_NAME || `${APP_NAME} Team`;
  const signerTitle = process.env.CORPORATE_REPLY_TITLE || '';
  const signerPhone = process.env.CORPORATE_REPLY_PHONE || '';
  const signature = [signerName, signerTitle, APP_NAME, signerPhone].filter(Boolean).map(esc).join('<br>');

  const p = 'style="margin: 0 0 16px; font-size: 15px; color: #22331b; line-height: 1.6;"';
  return {
    subject: `Re: Corporate Wellness Inquiry – ${APP_NAME} x ${e.company}`,
    html: `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 8px;">
      <p ${p}>Dear ${esc(e.name)},</p>
      <p ${p}>Thank you for reaching out and expressing interest in ${APP_NAME} for ${esc(e.company)}. We are excited about the opportunity to support your team's health and well-being goals.</p>
      <p ${p}>${APP_NAME} is designed to help organizations boost employee engagement, reduce burnout, and build healthier workplace habits through science-backed wellness tools like intention login, breathing exercises, meditations, and affirmations.</p>
      <p ${p}>We would love to schedule a brief 15-minute discovery call and live demo to walk you through how the platform works. Please let us know your convenient time and date.</p>
      <p ${p}>Looking forward to connecting soon!</p>
      <p ${p}>Best regards,</p>
      <p ${p}>${signature}</p>
    </div>`,
  };
};

export const buildTeamNotification = (e: any) => ({
  subject: `[Corporate Enquiry] ${e.company} - ${e.name}`,
  html: `
    <div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; max-width: 560px;">
      <h2 style="color: #0a331c;">New corporate enquiry</h2>
      <table style="border-collapse: collapse; font-size: 14px;">
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Name</td><td><strong>${esc(e.name)}</strong></td></tr>
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Company</td><td>${esc(e.company)}</td></tr>
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Mobile</td><td>${esc(e.phone)}</td></tr>
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Email</td><td>${esc(e.email)}</td></tr>
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Employees</td><td>${esc(e.teamSize)}</td></tr>
        <tr><td style="padding: 6px 16px 6px 0; color: #66785c;">Country</td><td>${esc(e.country)}</td></tr>
      </table>
      <p style="color: #66785c; font-size: 12px;">Also saved in the admin panel under Corporate Enquiries.</p>
    </div>`,
});
