import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "GS-U57R7",
    "customerName": "Whaheduzzaman Shoikot",
    "email": "shoikotzaman@gmail.com",
    "phone": "+8801714383678",
    "address": "House:17; Road:15",
    "city": "Dhaka",
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796923212530__L",
        "productId": "custom-product-1796923212530",
        "name": "Speedo Full-Sleeve Compression Skin T-Shirt (Black)",
        "category": "accessories",
        "variant": "L",
        "price": 450,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 450,
    "shipping": 80,
    "total": 510,
    "placedAt": "Dec 30, 2026",
    "status": "In Transit",
    "stageDates": {
      "Order Placed": "Dec 30 Wednesday",
      "Order Processing": "Dec 30 Wednesday",
      "In Transit": "Dec 30 Wednesday",
      "Out For Delivery": "Dec 31 Thursday",
      "Delivered": "Jan 1 Friday"
    },
    "estimatedDelivery": "Jan 1 Friday",
    "updatedAt": "2026-12-30 12:39:18",
    "channel": "Facebook",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "discountAmount": 20,
    "archived": false,
    "activityLog": [
      {
        "id": "created-GS-U57R7",
        "timestamp": "2026-12-30T06:38:10.883Z",
        "actor": "Facebook",
        "message": "Order #GS-U57R7 created for Whaheduzzaman Shoikot.",
        "tone": "neutral"
      }
    ],
    "whatsappNotification": {
      "status": "manual",
      "mode": "whatsapp-link",
      "recipientDigits": "8801714383678",
      "messageText": "Order Received — Gallery Sports ✅\n\nHi Whaheduzzaman, your order #GS-U57R7 has been confirmed by our team!\n\nOrder Summary:\n• 1x Speedo Full-Sleeve Compression Skin T-Shirt (Black) (L)\nTotal Amount: ৳510\nDelivery Address: House:17; Road:15, Dhaka\nEstimated Delivery: Jan 1 Friday\n\nWe are preparing your items now. Track live updates anytime in the Gallery Sports Customer Portal.",
      "whatsappUrl": "https://wa.me/8801714383678?text=Order%20Received%20%E2%80%94%20Gallery%20Sports%20%E2%9C%85%0A%0AHi%20Whaheduzzaman%2C%20your%20order%20%23GS-U57R7%20has%20been%20confirmed%20by%20our%20team!%0A%0AOrder%20Summary%3A%0A%E2%80%A2%201x%20Speedo%20Full-Sleeve%20Compression%20Skin%20T-Shirt%20(Black)%20(L)%0ATotal%20Amount%3A%20%E0%A7%B3510%0ADelivery%20Address%3A%20House%3A17%3B%20Road%3A15%2C%20Dhaka%0AEstimated%20Delivery%3A%20Jan%201%20Friday%0A%0AWe%20are%20preparing%20your%20items%20now.%20Track%20live%20updates%20anytime%20in%20the%20Gallery%20Sports%20Customer%20Portal.",
      "sentAt": "2026-12-30T06:38:53.539Z",
      "note": "WhatsApp Cloud API credentials are not configured on the server; generated pre-filled WhatsApp Business dispatch link."
    },
    "pathao": {
      "consignmentId": "DG3012266M7HN9",
      "merchantOrderId": "GS-U57R7",
      "courierStatus": "Order_Created",
      "courierStatusLabel": "Order Created",
      "deliveryFee": 60,
      "dispatchedAt": "2026-12-30 12:39:18",
      "updatedAt": "2026-12-30 12:39:18",
      "events": [
        {
          "status": "Order_Created",
          "event": "order.created",
          "timestamp": "2026-12-30 12:39:18",
          "note": "Order Created"
        }
      ]
    }
  }
];
