# SiteTrack Pro - SaaS Transition Plan

This document outlines the strategic roadmap for transitioning SiteTrack Pro from a local-only mobile application to a fully-fledged cloud-based Software as a Service (SaaS) platform.

## 🌟 Why Transition to a SaaS?

1. **Real-Time Collaboration**: Allow site managers, accountants, and business owners to log in from different devices and see the same updated attendance and billing data.
2. **Cloud Backup & Security**: Users never have to worry about losing their device or their data.
3. **Multi-Platform Access (Web & Mobile)**: Expo supports web deployment natively. We can deploy a web dashboard for administrators while site supervisors use the mobile app.
4. **Monetization (Recurring Revenue)**: Offer a free tier (e.g., manage up to 2 sites and 5 staff) and charge a monthly/yearly subscription for premium features or unlimited usage.

---

## 🛠️ Required Technical Updates

### 1. Cloud Database & Backend
*   **Current State**: Data is saved to the device using `AsyncStorage`.
*   **Update Needed**: Migrate data storage to a Backend-as-a-Service (BaaS) like **Supabase** or **Firebase**. Both offer robust React Native/Expo SDKs, real-time sync, and relational/document database capabilities.

### 2. Authentication System (Auth)
*   **Current State**: No login required; anyone with the app installed can view all data.
*   **Update Needed**: 
    *   Implement user authentication (Sign Up, Login, Password Reset).
    *   Enable Email/Password authentication and Social Logins (Google/Apple).

### 3. Database Schema & Multi-Tenancy Architecture
*   **Current State**: Flat JSON files in local storage.
*   **Update Needed**: 
    *   Design a schema where every database record (Staff, Site, Attendance, Bill) is explicitly tied to a `company_id` or `user_id`. 
    *   Implement Row Level Security (RLS) so users can *only* fetch and modify their own company's data.

### 4. API Integration & State Management
*   **Current State**: Direct `AsyncStorage.getItem()` and `setItem()` calls within components.
*   **Update Needed**: 
    *   Replace local storage calls with network API calls.
    *   Introduce a data-fetching library like **React Query (@tanstack/react-query)** to handle loading states, error handling, and cloud-caching beautifully.

### 5. Offline-First Synchronization (Crucial for Construction Sites)
*   **Current State**: App works 100% offline but never syncs anywhere.
*   **Update Needed**: The app must continue to function on sites with poor internet. It should save data locally when offline, then automatically push that data to the cloud (Supabase/Firebase) in the background once the device connects to the internet.

### 6. Role-Based Access Control (RBAC)
*   **Current State**: Every user has full admin access to payroll and bills.
*   **Update Needed**: 
    *   Define user roles (e.g., Administrator, Supervisor, Accountant).
    *   Restrict UI elements and API access based on roles (e.g., Supervisors can mark daily attendance but cannot view total financial bills).

### 7. Subscription & Payments Integration
*   **Current State**: Completely free.
*   **Update Needed**: Integrate **RevenueCat** to handle Apple App Store and Google Play subscriptions smoothly, and optionally **Stripe** for the web dashboard.

---

## 🚀 Iterative Implementation Roadmap

We strongly recommend an iterative approach to avoid breaking the current working version. 

### Phase 1: The Foundation (Auth & Cloud Database)
*   Setup a Supabase or Firebase project.
*   Build the `LoginScreen` and `SignUpScreen`.
*   Rewrite the existing `storage` service files to sync to the cloud database instead of `AsyncStorage`.

### Phase 2: User Experience (Offline Sync & Roles)
*   Implement React Query or WatermelonDB to handle offline capabilities, ensuring the app remains lightning-fast on construction sites.
*   Introduce user roles allowing business owners to invite their supervisors to the app.

### Phase 3: Monetization & Expansion (Web & Subscriptions)
*   Deploy the React Native Web build to a URL for desktop users.
*   Integrate RevenueCat natively to introduce paywalls and handle monthly subscription billing.

---

> **Note**: Ready to begin Phase 1? We can start by selecting a backend provider (Supabase is highly recommended for relational data like attendance) and building the Authentication screens!
