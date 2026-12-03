/**
 * mailer.js — Supports both Brevo HTTP API (BREVO_API_KEY) and
 * Nodemailer SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS).
 */

const nodemailer = require('nodemailer');

const SENDER_NAME = 'Ashwin Dates & Dry Fruits';
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

const getSenderEmail = () =>
  process.env.BREVO_SENDER_EMAIL ||
  process.env.SMTP_FROM ||
  process.env.SMTP_USER ||
  process.env.EMAIL_USER ||
  'ashwindatesanddryfruits@gmail.com';

const getSmtpConfig = () => {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  if (!user || !pass) return null;

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  return {
    host,
    port,
    secure,
    auth: {
      user: user.trim(),
      pass: pass.trim(),
    },
  };
};

let cachedTransporter = null;
const getTransporter = () => {
  const config = getSmtpConfig();
  if (!config) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport(config);
  }
  return cachedTransporter;
};

/**
 * Send via Brevo HTTP API.
 */
const sendViaBrevo = async ({ to, subject, htmlContent }) => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured');
  }

  const body = {
    sender: { name: SENDER_NAME, email: getSenderEmail() },
    to: [{ email: to }],
    subject,
    htmlContent,
  };

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Brevo API error ${response.status}: ${errText}`);
  }

  return await response.json();
};

/**
 * Send via Nodemailer SMTP.
 */
const sendViaSmtp = async ({ to, subject, htmlContent }) => {
  const transporter = getTransporter();
  if (!transporter) {
    throw new Error('SMTP credentials (SMTP_USER / SMTP_PASS) are not configured');
  }

  const info = await transporter.sendMail({
    from: `"${SENDER_NAME}" <${getSenderEmail()}>`,
    to,
    subject,
    html: htmlContent,
  });

  return info;
};

/**
 * Core email dispatcher — uses Brevo HTTP API and/or SMTP with automatic fallback.
 */
const sendEmail = async ({ to, subject, htmlContent }) => {
  if (!to) {
    throw new Error('Recipient email address is required');
  }

  const hasBrevo = Boolean(process.env.BREVO_API_KEY);
  const hasSmtp = Boolean(getSmtpConfig());

  if (!hasBrevo && !hasSmtp) {
    const msg =
      'Email service not configured. Please set SMTP_USER & SMTP_PASS (or BREVO_API_KEY) in backend .env.';
    console.error(`[Mailer] ${msg}`);
    throw new Error(msg);
  }

  // Prefer SMTP when explicitly requested or when Brevo is not configured
  const preferSmtp =
    hasSmtp && (!hasBrevo || process.env.EMAIL_PROVIDER === 'smtp');

  if (preferSmtp) {
    try {
      const info = await sendViaSmtp({ to, subject, htmlContent });
      return { provider: 'smtp', info };
    } catch (smtpErr) {
      console.error('[Mailer] SMTP send failed:', smtpErr.message);
      if (hasBrevo) {
        console.log('[Mailer] Attempting fallback to Brevo API...');
        const info = await sendViaBrevo({ to, subject, htmlContent });
        return { provider: 'brevo', info };
      }
      throw smtpErr;
    }
  }

  try {
    const info = await sendViaBrevo({ to, subject, htmlContent });
    return { provider: 'brevo', info };
  } catch (brevoErr) {
    console.error('[Mailer] Brevo API send failed:', brevoErr.message);
    if (hasSmtp) {
      console.log('[Mailer] Attempting fallback to SMTP...');
      const info = await sendViaSmtp({ to, subject, htmlContent });
      return { provider: 'smtp', info };
    }
    throw brevoErr;
  }
};

// ─── OTP Email ────────────────────────────────────────────────────────────────

const sendOtpEmail = async (email, otp, purpose) => {
  let purposeText = 'Verifying your account';
  let subject = `Your Verification OTP: ${otp} — Ashwin Dates & Dry Fruits`;

  if (purpose === 'forgot-password') {
    purposeText = 'Resetting your password';
    subject = `Password Reset OTP: ${otp} — Ashwin Dates & Dry Fruits`;
  } else if (purpose === 'login') {
    purposeText = 'Signing in to your account';
    subject = `Your Login OTP: ${otp} — Ashwin Dates & Dry Fruits`;
  }

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
      <div style="text-align: center; margin-bottom: 24px;">
        <span style="font-size: 40px;">🌴</span>
        <h2 style="color: #3d6b35; margin-top: 8px; margin-bottom: 4px; font-weight: 800; font-size: 24px;">Ashwin Dates &amp; Dry Fruits</h2>
        <p style="color: #64748b; font-size: 14px; margin: 0;">Premium Dates, Dry Fruits, Seeds &amp; Spices</p>
      </div>

      <div style="border-top: 1px solid #f1f5f9; padding-top: 24px; margin-bottom: 24px;">
        <p style="color: #334155; font-size: 16px; line-height: 1.5; margin: 0 0 16px 0;">Hello,</p>
        <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 24px 0;">
          We received a request for <strong>${purposeText}</strong>. Please use the following One-Time Password (OTP) to verify your request. This code is valid for <strong>10 minutes</strong>.
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <div style="display: inline-block; background: #f0fdf4; border: 2px dashed #3d6b35; border-radius: 12px; padding: 12px 36px; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #3d6b35;">
            ${otp}
          </div>
        </div>

        <p style="color: #dc2626; font-size: 13px; font-weight: 500; margin: 0 0 24px 0; text-align: center;">
          If you did not request this, you can safely ignore this email.
        </p>
      </div>

      <div style="border-top: 1px solid #f1f5f9; padding-top: 16px; text-align: center; color: #94a3b8; font-size: 12px;">
        <p style="margin: 0 0 4px 0;">&copy; ${new Date().getFullYear()} Ashwin Dates &amp; Dry Fruits. All rights reserved.</p>
        <p style="margin: 0;">Contact: +91 9442114559 | ${getSenderEmail()}</p>
      </div>
    </div>
  `;

  const result = await sendEmail({ to: email, subject, htmlContent });
  console.log(`✅ OTP email (${purpose}) sent to ${email} via ${result.provider}`);
  return result;
};

// ─── Admin Order Notification ─────────────────────────────────────────────────

const sendOrderNotificationToAdmin = async (order, shippingAddress, orderProducts) => {
  const adminEmail = process.env.ADMIN_EMAIL || getSenderEmail();
  const displayId = order.orderNumber || `ORD-${order._id.toString().slice(-6).toUpperCase()}`;

  const itemsHtml = orderProducts.map(p => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 10px; color: #334155; font-size: 14px;"><strong>${p.name}</strong> (${p.weight || '500g'})</td>
      <td style="padding: 10px; color: #64748b; font-size: 14px; text-align: center;">${p.quantity}</td>
      <td style="padding: 10px; color: #334155; font-size: 14px; text-align: right; font-weight: 600;">₹${p.price * p.quantity}</td>
    </tr>
  `).join('');

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #3d6b35, #6b4226); padding: 20px; border-radius: 12px; text-align: center; color: #ffffff; margin-bottom: 24px;">
        <h2 style="margin: 0; font-size: 22px; font-weight: 800;">🛒 New Customer Order Alert!</h2>
        <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Order Reference: ${displayId}</p>
      </div>
      <div style="margin-bottom: 20px;">
        <h3 style="color: #3d6b35; font-size: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px;">Customer Details</h3>
        <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Name:</strong> ${shippingAddress.name}</p>
        <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Phone:</strong> ${shippingAddress.phone}</p>
        <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Address:</strong> ${shippingAddress.street}, ${shippingAddress.city}, ${shippingAddress.state} - ${shippingAddress.pincode}</p>
        <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Payment:</strong> ${(order.paymentMethod || 'cod').toUpperCase()} (${(order.paymentStatus || 'pending').toUpperCase()})</p>
      </div>
      <div style="margin-bottom: 24px;">
        <h3 style="color: #3d6b35; font-size: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px;">Order Summary</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <thead>
            <tr style="background: #f8fafc; color: #64748b; font-size: 12px; text-transform: uppercase;">
              <th style="padding: 8px 10px; text-align: left;">Item</th>
              <th style="padding: 8px 10px; text-align: center;">Qty</th>
              <th style="padding: 8px 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; text-align: right;">
          <p style="margin: 4px 0; color: #64748b; font-size: 13px;">Subtotal: ₹${order.itemsPrice ?? (order.totalAmount - (order.shippingPrice || 0))}</p>
          <p style="margin: 4px 0; color: #64748b; font-size: 13px;">Shipping: ₹${order.shippingPrice || 0}</p>
          <p style="margin: 8px 0 0 0; color: #3d6b35; font-size: 18px; font-weight: 800;">Grand Total: ₹${order.totalAmount}</p>
        </div>
      </div>
    </div>
  `;

  try {
    const result = await sendEmail({
      to: adminEmail,
      subject: `🚨 New Order ${displayId} — ₹${order.totalAmount}`,
      htmlContent,
    });
    console.log(`✅ Admin order notification sent for ${displayId} via ${result.provider}`);
    return result;
  } catch (err) {
    console.error('Failed to send admin order notification:', err.message);
    throw err;
  }
};

// ─── Customer Order Confirmation ──────────────────────────────────────────────

const sendOrderConfirmationToCustomer = async (order, customerEmail, shippingAddress, orderProducts) => {
  if (!customerEmail) {
    console.warn('[Mailer] Skipping customer order confirmation: customer email missing.');
    return null;
  }

  const displayId = order.orderNumber || `ORD-${order._id.toString().slice(-6).toUpperCase()}`;

  const itemsHtml = orderProducts.map(p => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 10px; color: #334155; font-size: 14px;"><strong>${p.name}</strong> (${p.weight || '500g'})</td>
      <td style="padding: 10px; color: #64748b; font-size: 14px; text-align: center;">${p.quantity}</td>
      <td style="padding: 10px; color: #334155; font-size: 14px; text-align: right; font-weight: 600;">₹${p.price * p.quantity}</td>
    </tr>
  `).join('');

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #3d6b35, #5a582e); padding: 24px; border-radius: 12px; text-align: center; color: #ffffff; margin-bottom: 24px;">
        <span style="font-size: 36px;">🎉</span>
        <h2 style="margin: 8px 0 0 0; font-size: 22px; font-weight: 800;">Thank You for Your Order!</h2>
        <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Order Reference: <strong>${displayId}</strong></p>
      </div>
      <div style="margin-bottom: 20px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 12px 0;">Hello <strong>${shippingAddress.name}</strong>,</p>
        <p style="color: #64748b; font-size: 14px; margin: 0 0 16px 0;">We have received your order and are preparing it with care.</p>
      </div>
      <div style="margin-bottom: 24px;">
        <h3 style="color: #3d6b35; font-size: 15px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px;">Items Ordered</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <thead>
            <tr style="background: #f8fafc; color: #64748b; font-size: 12px; text-transform: uppercase;">
              <th style="padding: 8px 10px; text-align: left;">Item</th>
              <th style="padding: 8px 10px; text-align: center;">Qty</th>
              <th style="padding: 8px 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; text-align: right;">
          <p style="margin: 4px 0; color: #64748b; font-size: 13px;">Payment Method: <strong>Cash on Delivery (COD)</strong></p>
          <p style="margin: 4px 0; color: #64748b; font-size: 13px;">Subtotal: ₹${order.itemsPrice ?? (order.totalAmount - (order.shippingPrice || 0))}</p>
          <p style="margin: 4px 0; color: #64748b; font-size: 13px;">Shipping: ₹${order.shippingPrice || 0}</p>
          <p style="margin: 8px 0 0 0; color: #3d6b35; font-size: 18px; font-weight: 800;">Total: ₹${order.totalAmount}</p>
        </div>
      </div>
      <div style="margin-bottom: 24px; background: #fdfdfd; border: 1px solid #f1f5f9; padding: 16px; border-radius: 10px;">
        <h4 style="margin: 0 0 8px 0; color: #334155; font-size: 14px;">Shipping To:</h4>
        <p style="margin: 2px 0; color: #64748b; font-size: 13px;">${shippingAddress.street}, ${shippingAddress.city}</p>
        <p style="margin: 2px 0; color: #64748b; font-size: 13px;">${shippingAddress.state} - ${shippingAddress.pincode}</p>
        <p style="margin: 2px 0; color: #64748b; font-size: 13px;">Phone: ${shippingAddress.phone}</p>
      </div>
      <div style="text-align: center; border-top: 1px solid #f1f5f9; padding-top: 20px; color: #94a3b8; font-size: 12px;">
        <p style="margin: 0 0 4px 0;">Need help? +91 9442114559 | ${getSenderEmail()}</p>
        <p style="margin: 0;">&copy; ${new Date().getFullYear()} Ashwin Dates &amp; Dry Fruits</p>
      </div>
    </div>
  `;

  try {
    const result = await sendEmail({
      to: customerEmail,
      subject: `Order Confirmed! Reference: ${displayId} — Ashwin Dates`,
      htmlContent,
    });
    console.log(`✅ Order confirmation sent to ${customerEmail} via ${result.provider}`);
    return result;
  } catch (err) {
    console.error('Failed to send order confirmation:', err.message);
    throw err;
  }
};

// ─── Customer Order Cancellation Confirmation ─────────────────────────────────

const sendOrderCancellationToCustomer = async (order, customerEmail) => {
  if (!customerEmail) {
    console.warn('[Mailer] Skipping cancellation email: customer email missing.');
    return null;
  }

  const displayId = order.orderNumber || `ORD-${order._id.toString().slice(-6).toUpperCase()}`;
  const reasonText = order.cancelReason || 'Cancelled upon request';
  const customerName = order.shippingAddress?.name || order.userId?.name || 'Customer';

  const itemsHtml = (order.products || []).map(p => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 8px 10px; color: #334155; font-size: 14px;"><strong>${p.name}</strong> (${p.weight || '500g'})</td>
      <td style="padding: 8px 10px; color: #64748b; font-size: 14px; text-align: center;">${p.quantity}</td>
      <td style="padding: 8px 10px; color: #334155; font-size: 14px; text-align: right; font-weight: 600;">₹${p.price * p.quantity}</td>
    </tr>
  `).join('');

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #6b4226, #991b1b); padding: 24px; border-radius: 12px; text-align: center; color: #ffffff; margin-bottom: 24px;">
        <span style="font-size: 36px;">❌</span>
        <h2 style="margin: 8px 0 0 0; font-size: 22px; font-weight: 800;">Order Cancelled</h2>
        <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Order Reference: <strong>${displayId}</strong></p>
      </div>
      <div style="margin-bottom: 20px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 12px 0;">Hello <strong>${customerName}</strong>,</p>
        <p style="color: #64748b; font-size: 14px; line-height: 1.6; margin: 0 0 16px 0;">
          Your order <strong>${displayId}</strong> has been cancelled successfully.
        </p>
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 10px; padding: 12px 16px; color: #991b1b; font-size: 13px;">
          <strong>Cancellation Reason:</strong> ${reasonText}
        </div>
      </div>
      ${itemsHtml ? `
        <div style="margin-bottom: 24px;">
          <h3 style="color: #3d6b35; font-size: 15px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px;">Cancelled Items</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;">
            <thead>
              <tr style="background: #f8fafc; color: #64748b; font-size: 12px; text-transform: uppercase;">
                <th style="padding: 8px 10px; text-align: left;">Item</th>
                <th style="padding: 8px 10px; text-align: center;">Qty</th>
                <th style="padding: 8px 10px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
          </table>
          <div style="background: #f8fafc; padding: 12px 16px; border-radius: 8px; text-align: right;">
            <p style="margin: 0; color: #334155; font-size: 15px; font-weight: 700;">Order Total: ₹${order.totalAmount}</p>
          </div>
        </div>
      ` : ''}
      <div style="text-align: center; border-top: 1px solid #f1f5f9; padding-top: 20px; color: #94a3b8; font-size: 12px;">
        <p style="margin: 0 0 4px 0;">Questions? Contact us at +91 9442114559 | ${getSenderEmail()}</p>
        <p style="margin: 0;">&copy; ${new Date().getFullYear()} Ashwin Dates &amp; Dry Fruits</p>
      </div>
    </div>
  `;

  try {
    const result = await sendEmail({
      to: customerEmail,
      subject: `Order Cancelled: ${displayId} — Ashwin Dates`,
      htmlContent,
    });
    console.log(`✅ Order cancellation email sent to ${customerEmail} via ${result.provider}`);
    return result;
  } catch (err) {
    console.error('Failed to send order cancellation email:', err.message);
    throw err;
  }
};

// ─── Customer Order Status Update ─────────────────────────────────────────────

const sendOrderStatusUpdateToCustomer = async (order, customerEmail, newStatus) => {
  if (!customerEmail) return null;

  if (newStatus === 'cancelled') {
    return sendOrderCancellationToCustomer(order, customerEmail);
  }

  const displayId = order.orderNumber || `ORD-${order._id.toString().slice(-6).toUpperCase()}`;
  const statusUpper = newStatus.toUpperCase();

  let statusEmoji = '📦';
  let messageText = `Your order status has been updated to <strong>${statusUpper}</strong>.`;
  if (newStatus === 'confirmed') { statusEmoji = '✔️'; messageText = `Your order <strong>${displayId}</strong> has been confirmed and is being packed.`; }
  if (newStatus === 'shipped')   { statusEmoji = '🚚'; messageText = `Your order <strong>${displayId}</strong> has been shipped and is on its way!`; }
  if (newStatus === 'delivered') { statusEmoji = '✅'; messageText = `Your order <strong>${displayId}</strong> has been delivered! Enjoy your premium dates and dry fruits.`; }

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 40px;">${statusEmoji}</span>
        <h2 style="color: #3d6b35; margin-top: 8px; margin-bottom: 4px; font-weight: 800;">Order Status Update</h2>
        <p style="color: #64748b; font-size: 14px; margin: 0;">Order Reference: <strong>${displayId}</strong></p>
      </div>
      <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; margin-bottom: 20px; text-align: center;">
        <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 16px 0;">${messageText}</p>
        <div style="display: inline-block; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 20px; padding: 8px 24px; color: #166534; font-weight: 700; font-size: 14px;">
          Status: ${statusUpper}
        </div>
      </div>
      <div style="border-top: 1px solid #f1f5f9; padding-top: 16px; text-align: center; color: #94a3b8; font-size: 12px;">
        <p style="margin: 0;">Ashwin Dates &amp; Dry Fruits | Support: +91 9442114559</p>
      </div>
    </div>
  `;

  try {
    const result = await sendEmail({
      to: customerEmail,
      subject: `Order ${displayId} is now ${statusUpper}`,
      htmlContent,
    });
    console.log(`✅ Status update email sent to ${customerEmail} via ${result.provider}`);
    return result;
  } catch (err) {
    console.error('Failed to send status update email:', err.message);
    throw err;
  }
};

module.exports = {
  sendOtpEmail,
  sendOrderNotificationToAdmin,
  sendOrderConfirmationToCustomer,
  sendOrderCancellationToCustomer,
  sendOrderStatusUpdateToCustomer,
};
