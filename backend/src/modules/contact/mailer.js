"use strict";

const nodemailer = require("nodemailer");
const config = require("../../config");
const { escapeHtml, singleLine } = require("../../core/escape");

let transporter;

const isConfigured = () => Boolean(config.mail.host && config.mail.user && config.mail.pass);

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      requireTLS: !config.mail.secure, // refuse to send the password / message over plain text
      auth: { user: config.mail.user, pass: config.mail.pass },
      // Never let a slow mail server hang a request.
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
}

const row = (label, value) => `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${escapeHtml(label)}</b></td><td>${escapeHtml(value || "-")}</td></tr>`;

/** Every user-supplied value is HTML-escaped; subject/reply-to can never contain line breaks. */
async function sendContactEmail(c) {
  const fullName = `${c.firstName} ${c.lastName}`;
  const subject = singleLine(`New Contact Form Submission — ${c.topic || "General Inquiry"}`, 150);

  const html = `
    <h2>New Contact Form Submission</h2>
    <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
      ${row("Name", fullName)}${row("Email", c.email)}${row("Phone", c.phone)}${row("Company", c.companyName)}
      ${row("Job Title", c.jobTitle)}${row("District", c.district)}${row("Industry", c.industry)}${row("Topic", c.topic)}
    </table>
    <p><b>Message:</b></p>
    <p style="white-space:pre-wrap;font-family:Arial,sans-serif;font-size:14px">${escapeHtml(c.message)}</p>`;

  const text = [
    `Name: ${fullName}`, `Email: ${c.email}`, `Phone: ${c.phone}`, `Company: ${c.companyName || "-"}`,
    `Job Title: ${c.jobTitle || "-"}`, `District: ${c.district || "-"}`, `Industry: ${c.industry || "-"}`,
    `Topic: ${c.topic || "-"}`, "", c.message,
  ].join("\n");

  return getTransporter().sendMail({
    from: { name: "BIX Website", address: config.mail.from || config.mail.user },
    to: config.mail.recipients,
    replyTo: { name: singleLine(fullName, 100), address: c.email },
    subject,
    html,
    text,
  });
}

module.exports = { sendContactEmail, isConfigured };
