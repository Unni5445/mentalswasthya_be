// Emails for the corporate enquiry form: the automatic acknowledgement to the sender and the notification to the team.

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const APP_NAME = 'Mental Swasthya';

type Enquiry = { name: string; company: string; phone: string; email: string; teamSize: string; country: string };

// Automatic reply to a corporate enquiry, with a summary of what was entered in the form.
export const buildAcknowledgement = (e: Enquiry) => {
  const p = 'style="margin: 0 0 16px; font-size: 15px; color: #22331b; line-height: 1.6;"';
  const summary = [
    ['Name', e.name],
    ['Company', e.company],
    ['Mobile', e.phone],
    ['Email', e.email],
    ['No. of employees', e.teamSize.replace('-', '–')],
    ['Country', e.country],
  ];
  return {
    subject: `Re: Corporate Wellness Inquiry – ${APP_NAME} x ${e.company}`,
    html: `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 8px;">
      <p ${p}>Hello ${esc(e.name)},</p>
      <p ${p}>Thank you for reaching out to ${APP_NAME}. We have received your inquiry regarding Corporate Enquiry for ${esc(e.company)}.<br>We are excited about the opportunity to support your team's health and well-being goals.</p>
      <p ${p}>Summary of your details:</p>
      <ul style="margin: 0 0 16px; padding-left: 22px; font-size: 15px; color: #22331b; line-height: 1.8;">
        ${summary.map(([label, value]) => `<li>${label}: ${esc(value)}</li>`).join('\n        ')}
      </ul>
      <p ${p}>Our team will contact you shortly to discuss the next steps.</p>
      <p ${p}>We look forward to connecting with you soon.</p>
      <p ${p}>Best regards,</p>
      <p ${p}>${APP_NAME} Support Team</p>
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
