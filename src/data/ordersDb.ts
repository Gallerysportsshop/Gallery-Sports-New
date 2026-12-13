import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "PDL-1042",
    "customerName": "Alex Rivera",
    "email": "alex.rivera@gallerysports.club",
    "phone": "+880 1711 550210",
    "address": "House 24, Road 11, Banani",
    "city": "Dhaka",
    "paymentMethod": "card",
    "status": "Out For Delivery",
    "placedAt": "Dec 04, 2026",
    "estimatedDelivery": "Dec 06 Sunday",
    "stageDates": {
      "Order Placed": "Dec 04 Friday",
      "Order Processing": "Dec 04 Friday",
      "In Transit": "Dec 05 Saturday",
      "Out For Delivery": "Dec 12 Saturday",
      "Delivered": "Dec 06 Sunday"
    },
    "items": [
      {
        "key": "padelon-navy-match-jersey__L",
        "productId": "padelon-navy-match-jersey",
        "name": "Padelon® Match Pro Jersey",
        "category": "jersey",
        "variant": "L",
        "price": 58,
        "image": "/src/assets/images/product_jersey_match_1796310424484.jpg",
        "quantity": 1
      },
      {
        "key": "padelon-carbon-grip-pack__3-Pack",
        "productId": "padelon-carbon-grip-pack",
        "name": "Carbon Tack Overgrip Trio",
        "category": "accessories",
        "variant": "3-Pack",
        "price": 18,
        "image": "/src/assets/images/product_accessories_kit_1796310425106.jpg",
        "quantity": 2
      }
    ],
    "subtotal": 94,
    "shipping": 0,
    "total": 94,
    "updatedAt": "2026-12-13T09:41:28.681Z",
    "whatsappNotification": {
      "status": "manual",
      "mode": "whatsapp-link",
      "recipientDigits": "8801711550210",
      "messageText": "Order Received — Gallery Sports ✅\n\nHi Alex, your order #PDL-1042 has been confirmed by our team!\n\nOrder Summary:\n• 1x Padelon® Match Pro Jersey (L)\n• 2x Carbon Tack Overgrip Trio (3-Pack)\nTotal Amount: ৳94\nDelivery Address: House 24, Road 11, Banani, Dhaka\nEstimated Delivery: Dec 06 Sunday\n\nWe are preparing your items now. Track live updates anytime in the Gallery Sports Customer Portal.",
      "whatsappUrl": "https://wa.me/8801711550210?text=Order%20Received%20%E2%80%94%20Gallery%20Sports%20%E2%9C%85%0A%0AHi%20Alex%2C%20your%20order%20%23PDL-1042%20has%20been%20confirmed%20by%20our%20team!%0A%0AOrder%20Summary%3A%0A%E2%80%A2%201x%20Padelon%C2%AE%20Match%20Pro%20Jersey%20(L)%0A%E2%80%A2%202x%20Carbon%20Tack%20Overgrip%20Trio%20(3-Pack)%0ATotal%20Amount%3A%20%E0%A7%B394%0ADelivery%20Address%3A%20House%2024%2C%20Road%2011%2C%20Banani%2C%20Dhaka%0AEstimated%20Delivery%3A%20Dec%2006%20Sunday%0A%0AWe%20are%20preparing%20your%20items%20now.%20Track%20live%20updates%20anytime%20in%20the%20Gallery%20Sports%20Customer%20Portal.",
      "sentAt": "2026-12-12T13:45:22.771Z",
      "note": "WhatsApp Cloud API credentials are not configured on the server; generated pre-filled WhatsApp Business dispatch link."
    },
    "pathao": {
      "consignmentId": "DG121226992T4L",
      "merchantOrderId": "PDL-1042",
      "courierStatus": "Pickup_Cancelled",
      "courierStatusLabel": "Pickup Cancelled",
      "deliveryFee": 60,
      "dispatchedAt": "2026-12-12 19:45:45",
      "updatedAt": "2026-12-12 19:46:27",
      "events": [
        {
          "status": "Pickup_Cancelled",
          "event": "order.pickup-cancelled",
          "timestamp": "2026-12-12 19:46:27",
          "note": "Pickup Cancelled"
        },
        {
          "status": "Order_Created",
          "event": "order.created",
          "timestamp": "2026-12-12 19:45:45",
          "note": "Order Created"
        }
      ]
    },
    "archived": true,
    "activityLog": [
      {
        "id": "act-1797154888681-95ay",
        "timestamp": "2026-12-13T09:41:28.681Z",
        "actor": "Studio Admin",
        "message": "Order archived",
        "tone": "neutral"
      }
    ]
  }
];
