import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "GS-3TCE6",
    "customerName": "TEST CUSTOMER - DO NOT DISPATCH",
    "email": "test@example.com",
    "phone": "01700000000",
    "address": "Test address, Badda, Dhaka",
    "area": "Middle Badda",
    "zone": "Badda",
    "city": "Dhaka",
    "pathaoCityId": 1,
    "pathaoZoneId": 30,
    "pathaoAreaId": 17094,
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910941065__Standard",
        "productId": "custom-product-1796910941065",
        "name": "UNO Regular Edition Card Game",
        "category": "outdoor",
        "variant": "Standard",
        "price": 100,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 100,
    "shipping": 60,
    "shippingSource": "pathao-api",
    "shippingWeightKg": 0.5,
    "total": 160,
    "placedAt": "Dec 30, 2026",
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Dec 30 Wednesday",
      "Order Processing": "Dec 30 Wednesday",
      "In Transit": "Dec 31 Thursday",
      "Out For Delivery": "Dec 31 Thursday",
      "Delivered": "Jan 1 Friday"
    },
    "estimatedDelivery": "Jan 1 Friday",
    "updatedAt": "2026-12-30T09:25:21.368Z",
    "channel": "Online Store",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Pathao Express",
    "clientRequestId": "chk_2275a9d8e2e447ec9fef4ea9cd27ab24",
    "activityLog": [
      {
        "id": "act-1798622721368-nt8k",
        "timestamp": "2026-12-30T09:25:21.368Z",
        "actor": "Studio Admin",
        "message": "Order archived",
        "tone": "neutral"
      },
      {
        "id": "created-GS-3TCE6",
        "timestamp": "2026-12-30T09:24:52.885Z",
        "actor": "Online Store",
        "message": "Order #GS-3TCE6 created for TEST CUSTOMER - DO NOT DISPATCH.",
        "tone": "neutral"
      }
    ],
    "archived": true
  },
  {
    "orderId": "GS-CHK01",
    "customerName": "TEST CUSTOMER - DO NOT DISPATCH",
    "email": "test-preview@example.com",
    "phone": "01700000000",
    "address": "Test address, Dhaka",
    "city": "Dhaka",
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910941065__Standard",
        "productId": "custom-product-1796910941065",
        "name": "UNO Regular Edition Card Game",
        "category": "outdoor",
        "variant": "Standard",
        "price": 100,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 100,
    "shipping": 80,
    "shippingSource": "fallback",
    "shippingWeightKg": 0.5,
    "total": 180,
    "placedAt": "Dec 30, 2026",
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Dec 30 Wednesday",
      "Order Processing": "Dec 30 Wednesday",
      "In Transit": "Dec 31 Thursday",
      "Out For Delivery": "Dec 31 Thursday",
      "Delivered": "Jan 1 Friday"
    },
    "estimatedDelivery": "Jan 1 Friday",
    "updatedAt": "2026-12-30T09:01:33.347Z",
    "channel": "Online Store",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "clientRequestId": "chk_verify_uno_preview_001",
    "activityLog": [
      {
        "id": "created-GS-CHK01",
        "timestamp": "2026-12-30T09:01:33.347Z",
        "actor": "Online Store",
        "message": "Order #GS-CHK01 created for TEST CUSTOMER - DO NOT DISPATCH.",
        "tone": "neutral"
      }
    ]
  },
  {
    "orderId": "GS-MZPE3",
    "customerName": "TEST CUSTOM ORDER - DO NOT DISPATCH",
    "email": "",
    "phone": "+8801700000000",
    "address": "Test address, Dhaka",
    "city": "Dhaka",
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910941065__Standard",
        "productId": "custom-product-1796910941065",
        "name": "UNO Regular Edition Card Game",
        "category": "outdoor",
        "variant": "Standard",
        "price": 100,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 100,
    "shipping": 80,
    "total": 180,
    "placedAt": "Dec 30, 2026",
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Dec 30 Wednesday",
      "Order Processing": "Dec 30 Wednesday",
      "In Transit": "Dec 31 Thursday",
      "Out For Delivery": "Dec 31 Thursday",
      "Delivered": "Jan 1 Friday"
    },
    "estimatedDelivery": "Jan 1 Friday",
    "updatedAt": "2026-12-30T08:52:03.083Z",
    "channel": "WhatsApp",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "archived": true,
    "activityLog": [
      {
        "id": "act-1798620723083-d7bw",
        "timestamp": "2026-12-30T08:52:03.083Z",
        "actor": "Studio Admin",
        "message": "Order archived",
        "tone": "neutral"
      },
      {
        "id": "created-GS-MZPE3",
        "timestamp": "2026-12-30T08:51:24.633Z",
        "actor": "WhatsApp",
        "message": "Order #GS-MZPE3 created for TEST CUSTOM ORDER - DO NOT DISPATCH.",
        "tone": "neutral"
      }
    ]
  },
  {
    "orderId": "GS-QHGQC",
    "customerName": "TEST CUSTOM ORDER - DO NOT DISPATCH",
    "email": "",
    "phone": "+8801700000000",
    "address": "Test address, Dhaka",
    "city": "Dhaka",
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910941065__Standard",
        "productId": "custom-product-1796910941065",
        "name": "UNO Regular Edition Card Game",
        "category": "outdoor",
        "variant": "Standard",
        "price": 100,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 100,
    "shipping": 80,
    "total": 180,
    "placedAt": "Dec 30, 2026",
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Dec 30 Wednesday",
      "Order Processing": "Dec 30 Wednesday",
      "In Transit": "Dec 31 Thursday",
      "Out For Delivery": "Dec 31 Thursday",
      "Delivered": "Jan 1 Friday"
    },
    "estimatedDelivery": "Jan 1 Friday",
    "updatedAt": "2026-12-30T06:20:51.005Z",
    "channel": "WhatsApp",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "archived": false,
    "activityLog": [
      {
        "id": "created-GS-QHGQC",
        "timestamp": "2026-12-30T06:20:51.005Z",
        "actor": "WhatsApp",
        "message": "Order #GS-QHGQC created for TEST CUSTOM ORDER - DO NOT DISPATCH.",
        "tone": "neutral"
      }
    ]
  }
];
