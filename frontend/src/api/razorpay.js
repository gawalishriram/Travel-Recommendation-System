let razorpayPromise = null;

export function loadRazorpayScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  if (!razorpayPromise) {
    razorpayPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }
  return razorpayPromise;
}

export async function openRazorpayCheckout(orderResponse, { onSuccess, onFailure, onDismiss }) {
  const loaded = await loadRazorpayScript();
  if (!loaded || typeof window.Razorpay !== 'function') {
    throw new Error('Unable to load Razorpay Checkout SDK. Check your internet connection.');
  }

  const options = {
    key: orderResponse.razorpayKeyId,
    amount: orderResponse.amountInPaise,
    currency: orderResponse.currency || 'INR',
    name: 'TravelAI Platform',
    description: `${orderResponse.description || 'Travel Package'} (${orderResponse.bookingReference || ''})`,
    order_id: orderResponse.razorpayOrderId,
    prefill: {
      name: orderResponse.customerName || '',
      email: orderResponse.customerEmail || '',
      contact: orderResponse.customerPhone || '',
    },
    theme: {
      color: '#2563eb',
    },
    handler: (response) => {
      if (onSuccess) onSuccess(response);
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (resp) => {
    if (onFailure) onFailure(resp?.error || { description: 'Payment failed at Razorpay gateway.' });
  });
  rzp.open();
}
