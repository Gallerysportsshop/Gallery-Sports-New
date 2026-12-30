import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "GS-BYGB4",
    "customerName": "MD. IFTEKHAR ALAM",
    "email": "iftekharalamifti2213@gmail.com",
    "phone": "01742320186",
    "address": "1487,south donia",
    "area": "South Dhonia",
    "zone": "Dhonia",
    "city": "Dhaka",
    "pathaoCityId": 1,
    "pathaoZoneId": 264,
    "pathaoAreaId": 25079,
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
    "shipping": 60,
    "shippingSource": "pathao-api",
    "shippingWeightKg": 0.5,
    "total": 510,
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
    "updatedAt": "2026-12-30T09:36:46.878Z",
    "channel": "Online Store",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Pathao Express",
    "clientRequestId": "chk_401002dcf4594392a7cc7fb054968b56",
    "activityLog": [
      {
        "id": "created-GS-BYGB4",
        "timestamp": "2026-12-30T09:36:46.878Z",
        "actor": "Online Store",
        "message": "Order #GS-BYGB4 created for MD. IFTEKHAR ALAM.",
        "tone": "neutral"
      }
    ]
  }
];
