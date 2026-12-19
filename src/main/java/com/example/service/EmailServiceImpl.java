package com.example.service;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.example.exception.EmailDeliveryException;

import jakarta.mail.internet.MimeMessage;

@Service
public class EmailServiceImpl implements EmailService {

    private static final Logger logger = LoggerFactory.getLogger(EmailServiceImpl.class);
    private static final String OTP_SUBJECT = "TravelAI \u2013 Your Password Reset Verification Code";

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    @Value("${app.mail.from:}")
    private String configuredFromEmail;

    @Value("${app.mail.from-name:TravelAI Team}")
    private String fromName;

    @Value("${app.mail.resend-api-key:}")
    private String resendApiKey;

    @Value("${app.mail.brevo-api-key:}")
    private String brevoApiKey;

    private final RestClient restClient;

    public EmailServiceImpl() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(8000);
        factory.setReadTimeout(12000);
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public boolean isDeliveryConfigured() {
        return hasHttpsProvider() || hasSmtpCredentials();
    }

    @Override
    public void sendOtpEmail(String toEmail, String recipientName, String otpCode) {
        String plainText = buildOtpPlainText(otpCode);
        String htmlContent = buildOtpHtmlContent(otpCode);
        sendTransactionalEmailStrict(toEmail, OTP_SUBJECT, plainText, htmlContent);
    }

    @Override
    public void sendPasswordResetLinkEmail(String toEmail, String recipientName, String resetLink, int expiryMinutes) {
        String cleanName = (recipientName != null && !recipientName.isBlank()) ? recipientName : "TravelAI User";
        String plainText = "Hello " + cleanName + ",\n\n"
                + "We received a request to reset your TravelAI account password.\n"
                + "Use the link below to set a new password (valid for " + expiryMinutes + " minutes):\n\n"
                + resetLink + "\n\n"
                + "If you did not request a password reset, please ignore this email.\n\n"
                + "Thank you, TravelAI Team";

        String htmlContent = "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;\">"
                + "<h2 style=\"color:#0f172a;margin-top:0;\">TravelAI Password Reset</h2>"
                + "<p>Hello " + escapeHtml(cleanName) + ",</p>"
                + "<p>We received a request to reset your TravelAI account password. Click the button below to set a new password:</p>"
                + "<p style=\"margin:24px 0;\"><a href=\"" + escapeHtml(resetLink) + "\" style=\"background:#2563eb;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;\">Reset Password</a></p>"
                + "<p style=\"color:#64748b;font-size:13px;\">This link expires in <strong>" + expiryMinutes + " minutes</strong> and can only be used once.</p>"
                + "<p style=\"color:#64748b;font-size:13px;\">If you did not request a password reset, you can safely ignore this email.</p>"
                + "</div>";
        sendTransactionalEmailStrict(toEmail, "TravelAI \u2013 Reset Your Password", plainText, htmlContent);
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
        String plainText = "Hello " + cleanName + ",\n\n" + title + "\n\n" + bodyText + "\n\nThank you, TravelAI Team";
        String htmlContent = buildNotificationHtmlContent(cleanName, title, bodyText);
        if (!isDeliveryConfigured()) {
            logger.warn("Email delivery skipped (MAIL_USERNAME / MAIL_PASSWORD not configured) for recipient={}", maskForLog(toEmail));
            return;
        }
        try {
            dispatchEmail(toEmail, subject, plainText, htmlContent);
        } catch (Exception e) {
            logger.error("Failed to send notification email to={} subject={}: {}", maskForLog(toEmail), subject, e.getMessage());
        }
    }

    private void sendTransactionalEmailStrict(String toEmail, String subject, String plainText, String htmlContent) {
        if (!isDeliveryConfigured()) {
            logger.error("OTP email blocked: no SMTP or transactional email provider configured (set MAIL_USERNAME/MAIL_PASSWORD or RESEND_API_KEY/BREVO_API_KEY).");
            throw new EmailDeliveryException(
                    "Email delivery is not configured on the server. Please configure SMTP credentials (MAIL_USERNAME / MAIL_PASSWORD) or an email provider API key.");
        }
        try {
            dispatchEmail(toEmail, subject, plainText, htmlContent);
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (Exception e) {
            logger.error("Failed to deliver email to={} subject={}: {}", maskForLog(toEmail), subject, e.getMessage());
            throw new EmailDeliveryException(
                    "Unable to deliver verification code email right now. Please verify email server settings and try again.",
                    e);
        }
    }

    private void dispatchEmail(String toEmail, String subject, String plainText, String htmlContent) throws Exception {
        if (hasSmtpCredentials()) {
            sendViaSmtp(toEmail, subject, plainText, htmlContent);
            return;
        }
        if (resendApiKey != null && !resendApiKey.isBlank()) {
            sendViaResend(toEmail, subject, plainText, htmlContent);
            return;
        }
        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            sendViaBrevo(toEmail, subject, plainText, htmlContent);
            return;
        }
        throw new EmailDeliveryException("No configured email transport available.");
    }

    private void sendViaSmtp(String toEmail, String subject, String plainText, String htmlContent) throws Exception {
        String sender = resolveSenderAddress();
        if (mailSender == null || sender.isBlank()) {
            throw new EmailDeliveryException("SMTP JavaMailSender or sender email is missing.");
        }
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(sender, fromName);
        helper.setTo(toEmail);
        helper.setSubject(subject);
        helper.setText(plainText, htmlContent);
        mailSender.send(message);
        logger.info("SMTP email sent successfully to={} subject={}", maskForLog(toEmail), subject);
    }

    private void sendViaResend(String toEmail, String subject, String plainText, String htmlContent) {
        String sender = resolveSenderAddress();
        if (sender.isBlank()) {
            throw new EmailDeliveryException("MAIL_FROM must be set when using RESEND_API_KEY.");
        }
        Map<String, Object> body = Map.of(
                "from", fromName + " <" + sender + ">",
                "to", List.of(toEmail),
                "subject", subject,
                "text", plainText,
                "html", htmlContent
        );
        restClient.post()
                .uri("https://api.resend.com/emails")
                .header("Authorization", "Bearer " + resendApiKey.trim())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
        logger.info("Resend email sent successfully to={} subject={}", maskForLog(toEmail), subject);
    }

    private void sendViaBrevo(String toEmail, String subject, String plainText, String htmlContent) {
        String sender = resolveSenderAddress();
        if (sender.isBlank()) {
            throw new EmailDeliveryException("MAIL_FROM or MAIL_USERNAME must be set when using BREVO_API_KEY.");
        }
        Map<String, Object> body = Map.of(
                "sender", Map.of("name", fromName, "email", sender),
                "to", List.of(Map.of("email", toEmail)),
                "subject", subject,
                "textContent", plainText,
                "htmlContent", htmlContent
        );
        restClient.post()
                .uri("https://api.brevo.com/v3/smtp/email")
                .header("api-key", brevoApiKey.trim())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
        logger.info("Brevo email sent successfully to={} subject={}", maskForLog(toEmail), subject);
    }

    private boolean hasSmtpCredentials() {
        return mailSender != null
                && mailUsername != null && !mailUsername.isBlank()
                && mailPassword != null && !mailPassword.isBlank();
    }

    private boolean hasHttpsProvider() {
        return (resendApiKey != null && !resendApiKey.isBlank())
                || (brevoApiKey != null && !brevoApiKey.isBlank());
    }

    private String resolveSenderAddress() {
        if (configuredFromEmail != null && !configuredFromEmail.isBlank()) {
            return configuredFromEmail.trim();
        }
        return mailUsername != null ? mailUsername.trim() : "";
    }

    private String maskForLog(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String prefix = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return prefix + "***@" + parts[1];
    }

    private String escapeHtml(String input) {
        if (input == null) return "";
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private String buildOtpPlainText(String otp) {
        return "Hello,\n\n"
                + "We received a request to reset your TravelAI account password.\n\n"
                + "Your 6-digit verification code is:\n\n"
                + otp + "\n\n"
                + "This code expires after 5 minutes.\n\n"
                + "If you did not request a password reset, please ignore this email.\n\n"
                + "Thank you, TravelAI Team";
    }

    private String buildOtpHtmlContent(String otp) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:Segoe UI,Arial,sans-serif;background:#f4f6f9;padding:20px;color:#1e293b;'>"
                + "<div style='max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;'>"
                + "<div style='background:#0f172a;padding:24px;text-align:center;color:#fff;'>"
                + "<h1 style='margin:0;font-size:24px;'>TravelAI</h1>"
                + "<p style='margin:4px 0 0;opacity:0.8;font-size:13px;'>Password Reset Verification</p></div>"
                + "<div style='padding:28px;'>"
                + "<p style='font-size:15px;margin-top:0;'>Hello,</p>"
                + "<p style='color:#475569;line-height:1.6;'>We received a request to reset your TravelAI account password.</p>"
                + "<p style='color:#475569;line-height:1.6;'>Your 6-digit verification code is:</p>"
                + "<div style='background:#f0f7ff;border:2px dashed #2563eb;border-radius:12px;padding:18px;text-align:center;margin:20px 0;'>"
                + "<div style='font-size:32px;font-weight:800;letter-spacing:8px;color:#2563eb;'>" + escapeHtml(otp) + "</div>"
                + "<div style='font-size:12px;color:#dc2626;margin-top:8px;font-weight:600;'>This code expires after 5 minutes.</div></div>"
                + "<p style='font-size:13px;color:#64748b;'>If you did not request a password reset, please ignore this email.</p>"
                + "<p style='font-size:14px;color:#334155;margin-bottom:0;'>Thank you, TravelAI Team</p>"
                + "</div></div></body></html>";
    }

    private String buildNotificationHtmlContent(String name, String title, String bodyText) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:Segoe UI,Arial,sans-serif;background:#f4f6f9;padding:20px;color:#1e293b;'>"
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
