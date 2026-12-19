package com.example.service;

public interface EmailService {

    boolean isDeliveryConfigured();

    void sendOtpEmail(String toEmail, String recipientName, String otpCode);

    void sendPasswordResetLinkEmail(String toEmail, String recipientName, String resetLink, int expiryMinutes);

    void sendNotificationEmail(String toEmail, String recipientName, String subject, String title, String bodyText);
}
