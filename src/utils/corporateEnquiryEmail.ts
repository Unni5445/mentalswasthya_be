// Emails for the corporate enquiry form: the automatic acknowledgement to the sender and the notification to the team.

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const APP_NAME = 'Mental Swasthya';

type Enquiry = { name: string; company: string; phone: string; email: string; teamSize: string; country: string };

// Automatic reply to a corporate enquiry, with a summary of what was entered in the form.
export const buildAcknowledgement = (e: Enquiry) => {
  const p = 'style="margin: 0 0 16px; font-size: 15px; color: #3f4a3a; line-height: 1.6;"';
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
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fbfbf9; border-radius: 16px; overflow: hidden; border: 1px solid #e1eadb;">
      <div style="background-color: #1c3217; background-image: linear-gradient(135deg, #1c3217 0%, #2f4e28 100%); padding: 32px 24px 36px; text-align: center;">
        <p style="margin: 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1.5px; color: #a8c896; font-weight: 700;">${APP_NAME}</p>
        <h1 style="margin: 14px 0 0; font-size: 30px; line-height: 1.35; font-weight: 700; color: #ffffff;">We Received<br>Your Message</h1>
      </div>
      <div style="padding: 36px 32px 24px;">
        <p style="margin: 0 0 20px; font-size: 18px; color: #1c3217; line-height: 1.5;">Hello <strong>${esc(e.name)}</strong>,</p>
        <p ${p}>Thank you for reaching out to ${APP_NAME}. We have received your Corporate Enquiry for ${esc(e.company)}.</p>
        <p ${p}>We are excited about the opportunity to support your team's health and well-being goals.</p>
        <div style="background: #f6f6ee; border: 1px solid #dfe5d3; border-radius: 10px; padding: 20px; margin: 24px 0; font-size: 15px; color: #1c3217; line-height: 1.6;">
          <p style="margin: 0 0 8px; font-size: 14px; font-weight: 700; color: #7d9667; text-transform: uppercase; letter-spacing: 0.5px;">Summary of your details:</p>
          ${summary.map(([label, value]) => `<div style="word-break: break-word;">${label}: ${esc(value)}</div>`).join('\n          ')}
        </div>
        <p ${p}>Our team will contact you shortly to discuss the next steps.</p>
        <p ${p}>We look forward to connecting with you soon.</p>
        <p ${p}>Best regards,<br><strong style="color: #1c3217;">${APP_NAME} Support Team</strong></p>
      </div>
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
