package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.PaymentDTO;
import com.example.dto.RefundDTO;
import com.example.service.PaymentService;

@RestController
@RequestMapping("/admin")
public class AdminPaymentRefundController {

    private final PaymentService paymentService;

    public AdminPaymentRefundController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping("/payments")
    public ResponseEntity<List<PaymentDTO>> getAllPayments() {
        return ResponseEntity.ok(paymentService.getAllPaymentsAdmin());
    }

    @GetMapping("/refunds")
    public ResponseEntity<List<RefundDTO>> getAllRefunds() {
        return ResponseEntity.ok(paymentService.getAllRefundsAdmin());
    }

    @PostMapping("/refunds/{refundId}/process")
    public ResponseEntity<RefundDTO> processRefund(
            @PathVariable Integer refundId,
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth) {
        String notes = body != null ? body.get("adminNotes") : null;
        return ResponseEntity.ok(paymentService.processRefund(refundId, Integer.valueOf(auth.getName()), notes));
    }

    @PostMapping("/refunds/{refundId}/reject")
    public ResponseEntity<RefundDTO> rejectRefund(
            @PathVariable Integer refundId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        return ResponseEntity.ok(paymentService.rejectRefund(refundId, Integer.valueOf(auth.getName()), body.get("adminNotes")));
    }
}
