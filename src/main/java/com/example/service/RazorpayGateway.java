package com.example.service;

import java.math.BigDecimal;

import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

import com.example.exception.BadRequestException;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;

@Component
public class RazorpayGateway {

    private static final Logger log = LoggerFactory.getLogger(RazorpayGateway.class);

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;

    public RazorpayGateway(String keyId, String keySecret, String webhookSecret) {
        this(keyId, keySecret, webhookSecret, null);
    }

    @Autowired
    public RazorpayGateway(
            @Value("${razorpay.key-id:}") String keyId,
            @Value("${razorpay.key-secret:}") String keySecret,
            @Value("${razorpay.webhook-secret:}") String webhookSecret,
            Environment environment) {
        this.keyId = keyId != null ? keyId.trim() : "";
        this.keySecret = keySecret != null ? keySecret.trim() : "";
        this.webhookSecret = webhookSecret != null ? webhookSecret.trim() : "";

        boolean isProd = environment != null && environment.acceptsProfiles(Profiles.of("prod"));
        if (isProd && !isConfigured()) {
            log.warn("Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in production; payment endpoints will fail safely until configured.");
        }
    }

    public boolean isConfigured() {
        return !keyId.isEmpty() && !keySecret.isEmpty();
    }

    public String getKeyId() {
        return keyId;
    }

    public String createOrder(long amountInPaise, String currency, String receipt) {
        if (!isConfigured()) {
            throw new BadRequestException(
                    "Razorpay test credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.");
        }
        try {
            RazorpayClient client = new RazorpayClient(keyId, keySecret);
            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountInPaise);
            orderRequest.put("currency", currency);
            orderRequest.put("receipt", receipt);
            orderRequest.put("payment_capture", 1);

            Order order = client.orders.create(orderRequest);
            return order.get("id");
        } catch (RazorpayException e) {
            throw new BadRequestException("Razorpay order creation failed: " + e.getMessage());
        }
    }

    public boolean verifyPaymentSignature(String orderId, String paymentId, String signature) {
        if (!isConfigured()) {
            throw new BadRequestException("Razorpay key secret is not configured on the server.");
        }
        if (orderId == null || orderId.isBlank()
                || paymentId == null || paymentId.isBlank()
                || signature == null || signature.isBlank()) {
            return false;
        }
        try {
            JSONObject attributes = new JSONObject();
            attributes.put("razorpay_order_id", orderId);
            attributes.put("razorpay_payment_id", paymentId);
            attributes.put("razorpay_signature", signature);
            return Utils.verifyPaymentSignature(attributes, keySecret);
        } catch (RazorpayException e) {
            return false;
        }
    }

    public boolean verifyWebhookSignature(String rawPayload, String signatureHeader) {
        if (webhookSecret.isEmpty()) {
            throw new BadRequestException("Razorpay webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured.");
        }
        if (signatureHeader == null || signatureHeader.isBlank()) {
            return false;
        }
        try {
            return Utils.verifyWebhookSignature(rawPayload, signatureHeader, webhookSecret);
        } catch (RazorpayException e) {
            return false;
        }
    }

    public String createRefund(String razorpayPaymentId, BigDecimal amountInInr, String notes) {
        if (!isConfigured()) {
            throw new BadRequestException("Razorpay test credentials are not configured on the server.");
        }
        try {
            RazorpayClient client = new RazorpayClient(keyId, keySecret);
            JSONObject refundRequest = new JSONObject();
            refundRequest.put("amount", amountInInr.multiply(BigDecimal.valueOf(100)).longValueExact());
            if (notes != null && !notes.isBlank()) {
                JSONObject notesObj = new JSONObject();
                notesObj.put("reason", notes);
                refundRequest.put("notes", notesObj);
            }
            com.razorpay.Refund refund = client.payments.refund(razorpayPaymentId, refundRequest);
            return refund.get("id");
        } catch (RazorpayException e) {
            throw new BadRequestException("Razorpay refund failed: " + e.getMessage());
        }
    }
}
