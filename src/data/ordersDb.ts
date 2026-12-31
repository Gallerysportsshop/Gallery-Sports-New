import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "GS-485NQ",
    "customerName": "Md Iftekhar Alam",
    "email": "iftekharalamifti2213@gmail.com",
    "phone": "01742320186",
    "address": "Dhaka",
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
    "total": 530,
    "placedAt": "Dec 31, 2026",
    "status": "Order Processing",
    "stageDates": {
      "Order Placed": "Dec 31 Thursday",
      "Order Processing": "Dec 31 Thursday",
      "In Transit": "Jan 1 Friday",
      "Out For Delivery": "Jan 1 Friday",
      "Delivered": "Jan 2 Saturday"
    },
    "estimatedDelivery": "Jan 2 Saturday",
    "updatedAt": "2026-12-31T09:14:57.058Z",
    "channel": "Online Store",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "archived": false,
    "activityLog": [
      {
        "id": "act-1798708284850-bxyf",
        "timestamp": "2026-12-31T09:11:24.848Z",
        "actor": "Studio Admin",
        "message": "Printed shipping label #LBL-485.",
        "tone": "neutral"
      },
      {
        "id": "created-GS-485NQ",
        "timestamp": "2026-12-31T09:10:53.526Z",
        "actor": "Online Store",
        "message": "Order #GS-485NQ created for Md Iftekhar Alam.",
        "tone": "neutral"
      }
    ],
    "labelInfo": {
      "labelId": "#LBL-485",
      "carrier": "Pathao Parcel",
      "trackingNumber": "PTH-GS-485NQ",
      "status": "In transit",
      "cost": 80,
      "createdAt": "Dec 31, 2026",
      "printedAt": "2026-12-31T09:11:23.804Z"
    },
    "whatsappNotification": {
      "status": "manual",
      "mode": "whatsapp-link",
      "recipientDigits": "8801742320186",
      "messageText": "Order Received — Gallery Sports ✅\n\nHi Md, your order #GS-485NQ has been confirmed by our team!\n\nOrder Summary:\n• 1x Speedo Full-Sleeve Compression Skin T-Shirt (Black) (L)\nTotal Amount: ৳530\nDelivery Address: Dhaka, Dhaka\nEstimated Delivery: Jan 2 Saturday\n\nWe are preparing your items now. Track live updates anytime in the Gallery Sports Customer Portal.",
      "whatsappUrl": "https://wa.me/8801742320186?text=Order%20Received%20%E2%80%94%20Gallery%20Sports%20%E2%9C%85%0A%0AHi%20Md%2C%20your%20order%20%23GS-485NQ%20has%20been%20confirmed%20by%20our%20team!%0A%0AOrder%20Summary%3A%0A%E2%80%A2%201x%20Speedo%20Full-Sleeve%20Compression%20Skin%20T-Shirt%20(Black)%20(L)%0ATotal%20Amount%3A%20%E0%A7%B3530%0ADelivery%20Address%3A%20Dhaka%2C%20Dhaka%0AEstimated%20Delivery%3A%20Jan%202%20Saturday%0A%0AWe%20are%20preparing%20your%20items%20now.%20Track%20live%20updates%20anytime%20in%20the%20Gallery%20Sports%20Customer%20Portal.",
      "sentAt": "2026-12-31T09:14:57.058Z",
      "note": "WhatsApp Cloud API credentials are not configured on the server; generated pre-filled WhatsApp Business dispatch link."
    }
  }
];
