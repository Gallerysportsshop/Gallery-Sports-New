import type { CustomerOrderRecord } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [
  {
    "orderId": "GS-A3UDL",
    "customerName": "TEST ORDER - Shoikot",
    "email": "gallerysportsshop@gmail.com",
    "phone": "01753557125",
    "address": "Merul Badda, Dhaka 1212 - TEST DO NOT DISPATCH",
    "city": "Dhaka",
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910142624__Special Edition",
        "productId": "custom-product-1796910142624",
        "name": "Naruto Shippuden UNO Card Game (Collector Edition)",
        "category": "outdoor",
        "variant": "Special Edition",
        "price": 200,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 200,
    "shipping": 80,
    "total": 280,
    "placedAt": "Jan 2, 2027",
    "status": "Order Placed",
    "stageDates": {
      "Order Placed": "Jan 2 Saturday",
      "Order Processing": "Jan 2 Saturday",
      "In Transit": "Jan 3 Sunday",
      "Out For Delivery": "Jan 3 Sunday",
      "Delivered": "Jan 4 Monday"
    },
    "estimatedDelivery": "Jan 4 Monday",
    "updatedAt": "2027-01-02T09:22:52.113Z",
    "channel": "WhatsApp",
    "paymentStatus": "Pending",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Inside Dhaka",
    "archived": true,
    "activityLog": [
      {
        "id": "act-1798881772114-b8q5",
        "timestamp": "2027-01-02T09:22:52.113Z",
        "actor": "Studio Admin",
        "message": "Order archived",
        "tone": "neutral"
      },
      {
        "id": "created-GS-A3UDL",
        "timestamp": "2027-01-02T09:20:00.899Z",
        "actor": "WhatsApp",
        "message": "Order #GS-A3UDL created for TEST ORDER - Shoikot.",
        "tone": "neutral"
      }
    ],
    "loyaltyPointsEarned": 2,
    "loyaltyPointsRedeemed": 0,
    "loyaltyDiscount": 0,
    "loyaltyEarnStatus": "pending",
    "loyaltyRedeemStatus": "none",
    "loyaltyBalanceAfterOrder": 0
  },
  {
    "orderId": "GS-TCSME",
    "customerName": "TEST ORDER - Shoikot",
    "email": "gallerysportsshop@gmail.com",
    "phone": "01753557125",
    "address": "Merul Badda, Dhaka 1212",
    "area": "Middle Badda",
    "zone": "Badda",
    "city": "Dhaka",
    "pathaoCityId": 1,
    "pathaoZoneId": 30,
    "pathaoAreaId": 17094,
    "paymentMethod": "cod",
    "items": [
      {
        "key": "custom-product-1796910142624__Special Edition",
        "productId": "custom-product-1796910142624",
        "name": "Naruto Shippuden UNO Card Game (Collector Edition)",
        "category": "outdoor",
        "variant": "Special Edition",
        "price": 200,
        "image": "",
        "quantity": 1
      }
    ],
    "subtotal": 200,
    "shipping": 60,
    "shippingSource": "pathao-api",
    "shippingWeightKg": 0.5,
    "total": 260,
    "placedAt": "Jan 2, 2027",
    "status": "Delivered",
    "stageDates": {
      "Order Placed": "Jan 2 Saturday",
      "Order Processing": "Jan 2 Saturday",
      "In Transit": "Jan 3 Sunday",
      "Out For Delivery": "Jan 3 Sunday",
      "Delivered": "Jan 2 Saturday"
    },
    "estimatedDelivery": "Jan 4 Monday",
    "updatedAt": "2027-01-02T09:23:14.008Z",
    "channel": "Online Store",
    "paymentStatus": "Paid",
    "fulfillmentStatus": "Unfulfilled",
    "deliveryMethod": "Pathao Express",
    "notes": "TEST ORDER - DO NOT DISPATCH",
    "clientRequestId": "chk_804478dda4b746e198220092154c5bfa",
    "activityLog": [
      {
        "id": "act-1798881794008-hwew",
        "timestamp": "2027-01-02T09:23:14.008Z",
        "actor": "Studio Admin",
        "message": "Order archived",
        "tone": "neutral"
      },
      {
        "id": "act-1798881683002-yyf9",
        "timestamp": "2027-01-02T09:21:23.002Z",
        "actor": "Studio Admin",
        "message": "Payment verified & marked Paid.",
        "tone": "neutral"
      },
      {
        "id": "created-GS-TCSME",
        "timestamp": "2027-01-02T09:18:38.184Z",
        "actor": "Online Store",
        "message": "Order #GS-TCSME created for TEST ORDER - Shoikot.",
        "tone": "neutral"
      }
    ],
    "loyaltyPointsEarned": 2,
    "loyaltyPointsRedeemed": 0,
    "loyaltyDiscount": 0,
    "loyaltyEarnStatus": "pending",
    "loyaltyRedeemStatus": "none",
    "loyaltyBalanceAfterOrder": 0,
    "whatsappNotification": {
      "status": "manual",
      "mode": "whatsapp-link",
      "recipientDigits": "8801753557125",
      "messageText": "Order Received — Gallery Sports ✅\n\nHi TEST, your order #GS-TCSME has been confirmed by our team!\n\nOrder Summary:\n• 1x Naruto Shippuden UNO Card Game (Collector Edition) (Special Edition)\nTotal Amount: ৳260\nDelivery Address: Merul Badda, Dhaka 1212, Dhaka\nEstimated Delivery: Jan 4 Monday\n\nWe are preparing your items now. Track live updates anytime in the Gallery Sports Customer Portal.",
      "whatsappUrl": "https://wa.me/8801753557125?text=Order%20Received%20%E2%80%94%20Gallery%20Sports%20%E2%9C%85%0A%0AHi%20TEST%2C%20your%20order%20%23GS-TCSME%20has%20been%20confirmed%20by%20our%20team!%0A%0AOrder%20Summary%3A%0A%E2%80%A2%201x%20Naruto%20Shippuden%20UNO%20Card%20Game%20(Collector%20Edition)%20(Special%20Edition)%0ATotal%20Amount%3A%20%E0%A7%B3260%0ADelivery%20Address%3A%20Merul%20Badda%2C%20Dhaka%201212%2C%20Dhaka%0AEstimated%20Delivery%3A%20Jan%204%20Monday%0A%0AWe%20are%20preparing%20your%20items%20now.%20Track%20live%20updates%20anytime%20in%20the%20Gallery%20Sports%20Customer%20Portal.",
      "sentAt": "2027-01-02T09:21:14.054Z",
      "note": "WhatsApp Cloud API credentials are not configured on the server; generated pre-filled WhatsApp Business dispatch link."
    },
    "archived": true
  }
];
