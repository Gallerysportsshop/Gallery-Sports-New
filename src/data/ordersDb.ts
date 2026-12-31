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
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Dec 31 Thursday",
      "Order Processing": "Dec 31 Thursday",
      "In Transit": "Jan 1 Friday",
      "Out For Delivery": "Jan 1 Friday",
      "Delivered": "Jan 2 Saturday"
    },
    "estimatedDelivery": "Jan 2 Saturday",
    "updatedAt": "2026-12-31T09:10:53.526Z",
    "channel": "Online Store",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "archived": false,
    "activityLog": [
      {
        "id": "created-GS-485NQ",
        "timestamp": "2026-12-31T09:10:53.526Z",
        "actor": "Online Store",
        "message": "Order #GS-485NQ created for Md Iftekhar Alam.",
        "tone": "neutral"
      }
    ]
  }
];
