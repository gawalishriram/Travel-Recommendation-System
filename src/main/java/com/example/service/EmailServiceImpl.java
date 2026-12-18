package com.example.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
public class EmailServiceImpl implements EmailService {

    private static final Logger logger = LoggerFactory.getLogger(EmailServiceImpl.class);

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String senderEmail;

    @Override
    public void sendOtpEmail(String toEmail, String recipientName, String otpCode) {
        String cleanName = (recipientName != null && !recipientName.isBlank()) ? recipientName : "Valued Traveler";
        String htmlContent = buildOtpHtmlContent(cleanName, otpCode);
        sendHtmlEmail(toEmail, "TravelAI - Your Password Reset Verification Code", htmlContent);
    }

    @Override
    public void sendPasswordResetLinkEmail(String toEmail, String recipientName, String resetLink, int expiryMinutes) {
        String cleanName = (recipientName != null && !recipientName.isBlank()) ? recipientName : "TravelAI User";
        String htmlContent = "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;\">"
                + "<h2 style=\"color:#0f172a;margin-top:0;\">TravelAI Password Reset</h2>"
                + "<p>Hello " + escapeHtml(cleanName) + ",</p>"
                + "<p>We received a request to reset your TravelAI account password. Click the button below to set a new password:</p>"
                + "<p style=\"margin:24px 0;\"><a href=\"" + escapeHtml(resetLink) + "\" style=\"background:#2563eb;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;\">Reset Password</a></p>"
                + "<p style=\"color:#64748b;font-size:13px;\">This link expires in <strong>" + expiryMinutes + " minutes</strong> and can only be used once.</p>"
                + "<p style=\"color:#64748b;font-size:13px;\">If you did not request a password reset, you can safely ignore this email.</p>"
                + "</div>";
        sendHtmlEmail(toEmail, "TravelAI - Reset Your Password", htmlContent);
    }

    @Override
    public void sendNotificationEmail(
            String toEmail,
            String recipientName,
            String subject,
            String title,
            String bodyText) {
        if (toEmail == null || toEmail.isBlank()) {
            return;
        }
        String cleanName = (recipientName != null && !recipientName.isBlank()) ? recipientName : "Traveler";
        String htmlContent = buildNotificationHtmlContent(cleanName, title, bodyText);
        sendHtmlEmail(toEmail, subject, htmlContent);
    }

    private void sendHtmlEmail(String toEmail, String subject, String htmlContent) {
        if (mailSender == null || senderEmail == null || senderEmail.isBlank()) {
            logger.warn("Email delivery skipped (MAIL_USERNAME / MAIL_PASSWORD not configured) for recipient={}", toEmail);
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(senderEmail, "TravelAI Platform");
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlContent, true);
            mailSender.send(message);
            logger.info("Email sent successfully to={} subject={}", toEmail, subject);
        } catch (Exception e) {
            logger.error("Failed to send email to={} subject={}: {}", toEmail, subject, e.getMessage());
        }
    }

    private String escapeHtml(String input) {
        if (input == null) return "";
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private String buildOtpHtmlContent(String name, String otp) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:Segoe UI,sans-serif;background:#f4f6f9;padding:20px;color:#1e293b;'>"
                + "<div style='max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;'>"
                + "<div style='background:#0f172a;padding:28px 24px;text-align:center;color:#fff;'>"
                + "<h1 style='margin:0;font-size:24px;'>TravelAI</h1>"
                + "<p style='margin:4px 0 0;opacity:0.8;font-size:13px;'>Account Security</p></div>"
                + "<div style='padding:28px;'>"
                + "<p style='font-size:16px;font-weight:600;'>Hello " + escapeHtml(name) + ",</p>"
                + "<p style='color:#475569;line-height:1.6;'>Use the verification code below to reset your password:</p>"
                + "<div style='background:#f0f7ff;border:2px dashed #2563eb;border-radius:12px;padding:18px;text-align:center;margin:20px 0;'>"
                + "<div style='font-size:32px;font-weight:800;letter-spacing:8px;color:#2563eb;'>" + escapeHtml(otp) + "</div>"
                + "<div style='font-size:12px;color:#dc2626;margin-top:8px;'>Valid for 15 minutes</div></div>"
                + "<p style='font-size:13px;color:#64748b;'>If you did not request this reset, please ignore this email.</p>"
                + "</div></div></body></html>";
    }

    private String buildNotificationHtmlContent(String name, String title, String bodyText) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:Segoe UI,sans-serif;background:#f4f6f9;padding:20px;color:#1e293b;'>"
                + "<div style='max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;'>"
                + "<div style='background:#0f172a;padding:24px;text-align:center;color:#fff;'>"
                + "<h2 style='margin:0;'>TravelAI Platform</h2></div>"
                + "<div style='padding:28px;'>"
                + "<h3 style='margin-top:0;color:#0f172a;'>" + escapeHtml(title) + "</h3>"
                + "<p style='color:#334155;'>Hello " + escapeHtml(name) + ",</p>"
                + "<p style='color:#475569;line-height:1.6;'>" + escapeHtml(bodyText) + "</p>"
                + "</div>"
                + "<div style='background:#f8fafc;padding:16px;text-align:center;font-size:12px;color:#94a3b8;'>TravelAI Platform</div>"
                + "</div></body></html>";
    }
}
