package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.BookingDTO;
import com.example.dto.PaymentDTO;
import com.example.dto.PaymentOrderResponse;
import com.example.dto.PaymentVerificationRequest;
import com.example.dto.RefundDTO;
import com.example.service.PaymentService;
import com.example.service.RazorpayGateway;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final RazorpayGateway razorpayGateway;

    public PaymentController(PaymentService paymentService, RazorpayGateway razorpayGateway) {
        this.paymentService = paymentService;
        this.razorpayGateway = razorpayGateway;
    }

    @GetMapping("/config")
    public ResponseEntity<Map<String, Object>> getPaymentConfig() {
        return ResponseEntity.ok(Map.of(
                "configured", razorpayGateway.isConfigured(),
                "gateway", "RAZORPAY"
        ));
    }

    @PostMapping("/create-order/{bookingId}")
    public ResponseEntity<PaymentOrderResponse> createOrder(
            @PathVariable Integer bookingId,
            Authentication auth) {
        return ResponseEntity.ok(paymentService.createOrder(bookingId, Integer.valueOf(auth.getName())));
    }

    @PostMapping("/verify")
    public ResponseEntity<BookingDTO> verifyPayment(
            @Valid @RequestBody PaymentVerificationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(paymentService.verifyPayment(request, Integer.valueOf(auth.getName())));
    }

    @PostMapping("/failure")
    public ResponseEntity<PaymentDTO> recordFailure(
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        Integer bookingId = Integer.valueOf(String.valueOf(body.get("bookingId")));
        String orderId = String.valueOf(body.get("razorpayOrderId"));
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(paymentService.recordFailure(bookingId, orderId, reason, Integer.valueOf(auth.getName())));
    }

    @PostMapping("/webhook")
    public ResponseEntity<Map<String, Object>> webhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
            @RequestHeader(value = "X-Razorpay-Event-Id", required = false) String eventId) {
        paymentService.handleWebhook(rawPayload, signature, eventId);
        return ResponseEntity.ok(Map.of("received", true));
    }

    @GetMapping("/my-payments")
    public ResponseEntity<List<PaymentDTO>> getMyPayments(Authentication auth) {
        return ResponseEntity.ok(paymentService.getMyPayments(Integer.valueOf(auth.getName())));
    }

    @GetMapping("/my-refunds")
    public ResponseEntity<List<RefundDTO>> getMyRefunds(Authentication auth) {
        return ResponseEntity.ok(paymentService.getMyRefunds(Integer.valueOf(auth.getName())));
    }
}
