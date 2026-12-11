import express from 'express';
import path from 'node:path';
import { createCmsAuthService } from './cmsAuth.ts';
import { createContactMailer } from './contactMailer.ts';
import { createCustomerStore } from './customerStore.ts';
import { createOrderStore, isValidOrderStatusInput } from './orderStore.ts';
import { createWhatsAppNotifier } from './whatsappNotifier.ts';

export interface ApiAppOptions {
  dataDir: string;
}

export function registerApiRoutes(
  app: express.Express,
  options: ApiAppOptions
): void {
  const safeDataDir = path.resolve(options.dataDir);
  const authFilePath = path.resolve(safeDataDir, 'cms-auth.json');
  const ordersFilePath = path.resolve(safeDataDir, 'orders.json');
  const customersFilePath = path.resolve(safeDataDir, 'customers.json');
  const contactFilePath = path.resolve(safeDataDir, 'contact-inquiries.json');

  const authService = createCmsAuthService(process.env, {
    storageFilePath: authFilePath,
  });
  const orderStore = createOrderStore({
    storageFilePath: ordersFilePath,
  });
  const customerStore = createCustomerStore(process.env, {
    storageFilePath: customersFilePath,
  });
  const whatsappNotifier = createWhatsAppNotifier(process.env);
  const contactMailer = createContactMailer(process.env, {
    storageFilePath: contactFilePath,
  });

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  const getClientIp = (req: express.Request): string =>
    req.ip || req.socket?.remoteAddress || 'unknown';

  app.get('/api/cms-auth/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(authService.getStatus());
  });

  app.post('/api/cms-auth/claim', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
    };
    const result = authService.claimAdminPassword({
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
      confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      email: result.email,
      expiresAt: result.expiresAt,
    });
  });

  app.post('/api/cms-auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
    };
    const result = authService.login({
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      email: result.email,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/cms-auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = authService.verifyBearerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      email: verified.payload.sub,
      expiresAt: verified.payload.exp,
    });
  });

  app.post('/api/cms-auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(authService.logout(req.headers.authorization));
  });

  // Real Customer Authentication & Profile Management (GitHub DB synced)
  app.post('/api/customers/signup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      fullName?: unknown;
      emailOrPhone?: unknown;
      password?: unknown;
    };
    const result = await customerStore.signupCustomer({
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      emailOrPhone: typeof body.emailOrPhone === 'string' ? body.emailOrPhone : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      customer: result.customer,
      expiresAt: result.expiresAt,
      githubSynced: result.githubSynced ?? false,
    });
  });

  app.post('/api/customers/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      emailOrPhone?: unknown;
      password?: unknown;
    };
    const result = customerStore.loginCustomer({
      emailOrPhone: typeof body.emailOrPhone === 'string' ? body.emailOrPhone : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      customer: result.customer,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/customers/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = customerStore.verifyCustomerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      customer: verified.customer,
      expiresAt: verified.payload.exp,
    });
  });

  app.patch('/api/customers/profile', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = customerStore.verifyCustomerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Please sign in to update your customer details.' });
      return;
    }

    const body = (req.body ?? {}) as {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      address?: unknown;
      city?: unknown;
    };

    const result = await customerStore.updateCustomerProfile(verified.customer.id, {
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      address: typeof body.address === 'string' ? body.address : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      customer: result.customer,
      githubSynced: result.githubSynced ?? false,
    });
  });

  app.post('/api/customers/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(customerStore.logoutCustomer(req.headers.authorization));
  });

  // Customer Order Creation & Individual Order Tracking
  app.post('/api/orders', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const created = orderStore.createOrder(req.body);
    if (!created) {
      res.status(400).json({ error: 'Invalid order details.' });
      return;
    }
    res.status(201).json({ order: created });
  });

  app.get('/api/orders/customer', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const email = typeof req.query.email === 'string' ? req.query.email : undefined;
    const phone = typeof req.query.phone === 'string' ? req.query.phone : undefined;
    if (!email && !phone) {
      res.status(400).json({ error: 'Customer email or phone is required.' });
      return;
    }
    const orders = orderStore.findByCustomerIdentity(email, phone);
    res.json({ orders });
  });

  app.get('/api/orders/track', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : '';
    if (!orderId.trim()) {
      res.status(400).json({ error: 'Order ID is required.' });
      return;
    }
    const found = orderStore.findByOrderId(orderId);
    if (!found) {
      res.status(404).json({ error: `Order #${orderId.trim().replace(/^#+/, '')} was not found.` });
      return;
    }
    res.json({
      order: {
        orderId: found.orderId,
        customerName: found.customerName.split(' ')[0] || 'Customer',
        city: found.city,
        paymentMethod: found.paymentMethod,
        items: found.items,
        subtotal: found.subtotal,
        shipping: found.shipping,
        total: found.total,
        placedAt: found.placedAt,
        status: found.status,
        stageDates: found.stageDates,
        estimatedDelivery: found.estimatedDelivery,
      },
    });
  });

  // Protected Admin Portal Customer Database Export (for GitHub Sync & Inspection)
  app.get('/api/admin/customers', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = authService.verifyBearerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    const rawServerRepo = (process.env.GITHUB_REPO ?? '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const rawServerBranch = (process.env.GITHUB_BRANCH ?? 'main').trim() || 'main';
    res.json({
      customers: customerStore.listPublicAdminCustomers(),
      accountsForGitHub: customerStore.listStoredAccounts(),
      serverGitHubConfigured: customerStore.isServerGitHubConfigured(),
      serverGitHubRepo: /^[^/\s]+\/[^/\s]+$/.test(rawServerRepo) ? rawServerRepo : '',
      serverGitHubBranch: rawServerBranch,
    });
  });

  // Protected Admin Portal Order Management
  app.get('/api/admin/orders', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = authService.verifyBearerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({
      orders: orderStore.listAllOrders(q),
      cloudApiConfigured: whatsappNotifier.isCloudApiConfigured(),
    });
  });

  app.patch('/api/admin/orders/:orderId/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = authService.verifyBearerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    const body = (req.body ?? {}) as {
      status?: unknown;
      estimatedDelivery?: unknown;
      sendWhatsApp?: unknown;
      brandName?: unknown;
    };
    if (!isValidOrderStatusInput(body.status)) {
      res.status(400).json({ error: 'Invalid order delivery status.' });
      return;
    }

    const existing = orderStore.findByOrderId(req.params.orderId);
    if (!existing) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    const shouldNotify =
      body.sendWhatsApp === true ||
      (body.sendWhatsApp !== false &&
        existing.status === 'Order Placed' &&
        body.status === 'Order Processing');

    const estDelivery =
      typeof body.estimatedDelivery === 'string' ? body.estimatedDelivery : undefined;

    let updated = orderStore.updateOrderStatus(
      req.params.orderId,
      body.status,
      estDelivery
    );
    if (!updated) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    let whatsappNotification = updated.whatsappNotification;
    if (shouldNotify) {
      const safeBrand =
        typeof body.brandName === 'string' && body.brandName.trim()
          ? body.brandName.trim().slice(0, 60)
          : 'Gallery Sports';
      whatsappNotification = await whatsappNotifier.sendOrderReceivedNotification(
        updated,
        safeBrand
      );
      updated =
        orderStore.updateOrderStatus(
          req.params.orderId,
          body.status,
          estDelivery,
          whatsappNotification
        ) ?? { ...updated, whatsappNotification };
    }

    res.json({
      order: updated,
      whatsappNotification,
      cloudApiConfigured: whatsappNotifier.isCloudApiConfigured(),
    });
  });

  // Public Contact Us Form -> Auto-forwards to Gallery Sports email with Reply-To customer & fixed subject
  app.post('/api/contact', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await contactMailer.submitContactInquiry(req.body);
    if (!result.ok) {
      res.status(result.status).json({
        error: result.error || 'Unable to send your message right now.',
        mailtoFallbackUrl: result.mailtoFallbackUrl,
      });
      return;
    }
    res.status(result.status).json({
      ok: true,
      emailSent: result.emailSent,
      provider: result.provider,
      subject: result.subject,
      recipient: result.recipient,
      mailtoFallbackUrl: result.mailtoFallbackUrl,
    });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });
}
