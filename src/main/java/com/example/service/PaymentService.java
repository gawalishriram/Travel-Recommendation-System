package com.example.service;

import java.util.List;

import com.example.dto.BookingDTO;
import com.example.dto.PaymentDTO;
import com.example.dto.PaymentOrderResponse;
import com.example.dto.PaymentVerificationRequest;
import com.example.dto.RefundDTO;

public interface PaymentService {

    PaymentOrderResponse createOrder(Integer bookingId, Integer userId);

    BookingDTO verifyPayment(PaymentVerificationRequest request, Integer userId);

    PaymentDTO recordFailure(Integer bookingId, String razorpayOrderId, String reason, Integer userId);

    void handleWebhook(String rawPayload, String signatureHeader, String eventIdHeader);

    List<PaymentDTO> getMyPayments(Integer userId);

    List<PaymentDTO> getAllPaymentsAdmin();

    List<RefundDTO> getMyRefunds(Integer userId);

    List<RefundDTO> getAllRefundsAdmin();

    RefundDTO processRefund(Integer refundId, Integer adminId, String adminNotes);

    RefundDTO rejectRefund(Integer refundId, Integer adminId, String adminNotes);
}
