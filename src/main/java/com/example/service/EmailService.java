package com.example.service;

public interface EmailService {

    void sendOtpEmail(String toEmail, String recipientName, String otpCode);

    void sendNotificationEmail(String toEmail, String recipientName, String subject, String title, String bodyText);
}
