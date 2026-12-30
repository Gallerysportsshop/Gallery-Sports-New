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
    "updatedAt": "2026-12-30T06:39:18.826Z",
    "channel": "Facebook",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Fulfilled",
    "deliveryMethod": "Pathao Express",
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
    "courierProvider": "pathao",
    "pathao": {
      "consignmentId": "DG3012266M7HN9",
      "merchantOrderId": "GS-U57R7",
      "courierStatus": "Pending",
      "courierStatusLabel": "Pending",
      "storeId": 119205,
      "deliveryFee": 60,
      "recipientCity": "Dhaka",
      "recipientZone": "60 feet",
      "dispatchedAt": "2026-12-30T06:39:18.826Z",
      "updatedAt": "2026-12-30T06:39:18.826Z",
      "events": [
        {
          "status": "Pending",
          "timestamp": "2026-12-30T06:39:18.826Z",
          "note": "Dispatched to Pathao Courier (DG3012266M7HN9)"
        }
      ]
    },
    "labelInfo": {
      "labelId": "#LBL-577",
      "carrier": "Pathao Parcel",
      "trackingNumber": "DG3012266M7HN9",
      "status": "In transit",
      "cost": 60,
      "createdAt": "2026-12-30T06:39:18.826Z"
    }
  }
];
