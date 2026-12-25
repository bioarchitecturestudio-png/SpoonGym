import crypto from "node:crypto";

export interface DbUser {
  id: string;
  email: string;
  full_name: string;
  role: "FREE" | "PRO" | "ADMIN";
  email_verified: boolean;
  auth_provider: "local" | "google" | "guest";
  password_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface DbSession {
  id: string;
  user_id: string;
  token_hash: string;
  ip_address?: string;
  user_agent?: string;
  expires_at: string;
  created_at: string;
  last_active_at: string;
}

export interface DbVerificationToken {
  id: string;
  user_id: string;
  email: string;
  code_hash: string;
  expires_at: string;
  used_at?: string;
  created_at: string;
}

export interface DbSubscription {
  id: string;
  user_id: string;
  provider: string;
  subscription_id: string;
  customer_id: string;
  status: "active" | "past_due" | "canceled" | "trialing";
  plan_tier: "PRO" | "ENTERPRISE";
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbDesign {
  id: string;
  user_id: string;
  name: string;
  preset_id: string;
  category: string;
  version: number;
  units: "mm" | "in";
  parameters_json: any;
  top_geometry_json: any;
  front_geometry_json: any;
  transforms_json: any;
  dimensions_json: any;
  display_settings_json: any;
  stats_json?: any;
  manufacturing_json?: any;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbDesignVersion {
  id: string;
  design_id: string;
  version: number;
  change_summary?: string;
  parameters_json: any;
  top_geometry_json: any;
  front_geometry_json: any;
  created_at: string;
}

export interface DbFacility {
  id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  active: boolean;
  capacity_profile: string;
  max_length_mm: number;
  max_width_mm: number;
  max_thickness_mm: number;
  min_length_mm: number;
  min_width_mm: number;
  capabilities_json: string[];
  materials_json: string[];
  service_levels_json: string[];
  contact_email: string;
  contact_phone?: string;
  contact_person?: string;
  public_description: string;
  created_at: string;
  updated_at: string;
}

export interface DbQuote {
  id: string;
  quote_number: string;
  user_id: string;
  design_id: string;
  design_version: number;
  facility_id: string;
  quantity: number;
  service_level: "CUSTOM" | "SMALL SERIES" | "PROFESSIONAL" | "INDUSTRIAL";
  base_cost: number;
  material_cost: number;
  fabrication_cost: number;
  finishing_cost: number;
  packaging_cost: number;
  delivery_cost: number;
  discount_percent: number;
  discount_amount: number;
  subtotal: number;
  taxes: number;
  total: number;
  currency: string;
  customer_info_json: any;
  status:
    | "PENDING_CONFIRMATION"
    | "CONFIRMED"
    | "IN_REVIEW"
    | "TOOLPATH_VERIFIED"
    | "IN_PRODUCTION"
    | "COMPLETED"
    | "CANCELED";
  idempotency_key?: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface DbOrder {
  id: string;
  order_number: string;
  quote_id: string;
  user_id: string;
  status:
    | "SUBMITTED"
    | "CONFIRMED"
    | "TOOLPATH_GENERATED"
    | "CNC_MILLING"
    | "HAND_FINISHING"
    | "DISPATCHED"
    | "DELIVERED"
    | "CANCELED";
  total_amount: number;
  currency: string;
  tracking_reference?: string;
  created_at: string;
  updated_at: string;
}

export interface DbIdempotencyKey {
  key: string;
  user_id: string;
  request_path: string;
  response_code: number;
  response_body_json: any;
  created_at: string;
  expires_at: string;
}

export interface DbAuditLog {
  id: string;
  event_type: string;
  user_id?: string;
  ip_address?: string;
  user_agent?: string;
  severity: "INFO" | "WARNING" | "ALERT" | "CRITICAL";
  details_json?: any;
  created_at: string;
}

export interface DbPremiumRequest {
  id: string;
  request_number: string;
  user_id?: string;
  full_name: string;
  email: string;
  company?: string;
  phone?: string;
  country?: string;
  service_types: string[];
  wood_preferences: string[];
  scale_volume: string;
  budget_range: string;
  estimated_timeline: string;
  design_id?: string;
  design_name?: string;
  design_state_snapshot?: any;
  project_brief: string;
  status: "PENDING_REVIEW" | "CONTACTED" | "PROPOSAL_SENT" | "IN_PROGRESS" | "COMPLETED" | "ARCHIVED";
  created_at: string;
  updated_at: string;
}

// ----------------------------------------------------------------------------
// In-Memory Relational Engine with Parameterized Abstraction
// Supports production PostgreSQL migration & instant zero-dependency execution
// ----------------------------------------------------------------------------
class DatabaseEngine {
  private users = new Map<string, DbUser>();
  private sessions = new Map<string, DbSession>();
  private verificationTokens = new Map<string, DbVerificationToken>();
  private subscriptions = new Map<string, DbSubscription>();
  private designs = new Map<string, DbDesign>();
  private designVersions = new Map<string, DbDesignVersion>();
  private facilities = new Map<string, DbFacility>();
  private quotes = new Map<string, DbQuote>();
  private orders = new Map<string, DbOrder>();
  private idempotencyKeys = new Map<string, DbIdempotencyKey>();
  private auditLogs: DbAuditLog[] = [];
  private premiumRequests = new Map<string, DbPremiumRequest>();

  constructor() {
    this.seedInitialFacilities();
    this.seedInitialAdmin();
    this.seedInitialPremiumRequests();
  }

  private seedInitialFacilities() {
    const safker: DbFacility = {
      id: "fac_safker_coacalco",
      name: "SAFKER Soluciones",
      city: "Coacalco",
      state: "Estado de México",
      country: "Mexico",
      active: true,
      capacity_profile: "Industrial",
      max_length_mm: 1800,
      max_width_mm: 450,
      max_thickness_mm: 75,
      min_length_mm: 100,
      min_width_mm: 20,
      capabilities_json: [
        "Large-Format 3-Axis & 5-Axis CNC Milling",
        "Heavy-Duty Hardwood Utensil & Paddle Shaping",
        "Food-Grade Mineral Oil & Beeswax Vacuum Dip",
        "Laser Serial Etching & Custom Brand Marking",
        "Precision Symmetrical Profile Verification",
      ],
      materials_json: [
        "Hard Rock Maple",
        "American Black Walnut",
        "White Ash",
        "Mesquite",
        "White Oak",
        "Beech",
        "European Cherry",
      ],
      service_levels_json: ["CUSTOM", "SMALL SERIES", "PROFESSIONAL", "INDUSTRIAL"],
      contact_email: "contacto@safker.com.mx",
      contact_phone: "+52 55 5874 9000",
      contact_person: "Ing. Alejandro Morales — Production Director",
      public_description:
        "Specialized precision digital fabrication atelier with heavy-duty large-format CNC capability for commercial utensils, bakery paddles, culinary cauldrons, and custom series production.",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.facilities.set(safker.id, safker);
  }

  private seedInitialAdmin() {
    // Seed default administrative account
    const adminUser: DbUser = {
      id: "usr_admin_master",
      email: "admin@spoongenerator.internal",
      full_name: "Master Administrator",
      role: "ADMIN",
      email_verified: true,
      auth_provider: "local",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.users.set(adminUser.id, adminUser);
  }

  private seedInitialPremiumRequests() {
    const demoReq1: DbPremiumRequest = {
      id: "pre_req_10492",
      request_number: "BIO-REQ-10492",
      full_name: "Chef Mateo Larrea",
      email: "m.larrea@restaurante-solsticio.es",
      company: "Restaurante Solsticio (2 Estrellas Michelin)",
      phone: "+34 91 582 3400",
      country: "España",
      service_types: [
        "Colección Exclusiva de Vajilla & Cubiertos de Autor",
        "Fabricación Digital Llave en Mano & Ebanistería de Precisión",
      ],
      wood_preferences: ["Nogal Negro Americano", "Cerezo Europeo"],
      scale_volume: "Serie Boutique (50-200 uds)",
      budget_range: "$3,500 - $8,000 USD",
      estimated_timeline: "Estándar (1-2 meses)",
      design_name: "Cuchara de Degustación Mole & Caldos",
      project_brief:
        "Diseño exclusivo de 120 cucharas de degustación ergonómicas con concavidad ovoide profunda para nuestro menú de maridaje de otoño 2026. Acabado en aceite de nuez orgánico con grabado láser del monograma 'SOLSTICIO'.",
      status: "IN_PROGRESS",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      updated_at: new Date().toISOString(),
    };

    const demoReq2: DbPremiumRequest = {
      id: "pre_req_10493",
      request_number: "BIO-REQ-10493",
      full_name: "Arq. Valentina Silva",
      email: "valentina@biomimic-arch.com",
      company: "Biomimetic Architecture Lab",
      phone: "+52 55 4120 7890",
      country: "México",
      service_types: [
        "Desarrollo de Software CAD y Algoritmos Paramétricos a Medida",
        "Consultoría Bio-Arquitectónica y Biomimética Computacional",
      ],
      wood_preferences: ["Arce Duro", "Roble Blanco"],
      scale_volume: "Desarrollo de Software / Algoritmo Continuo",
      budget_range: "$8,000 - $20,000 USD",
      estimated_timeline: "Flexible (Investigación & Desarrollo)",
      design_name: "Curvatura Paramétrica Bioclimática",
      project_brief:
        "Integración de un motor generativo propio en nuestro pipeline de diseño biofílico. Queremos adaptar el sistema de cálculo de esfuerzos FEA y curvas Hermite para componentes arquitectónicos a gran escala.",
      status: "PENDING_REVIEW",
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.premiumRequests.set(demoReq1.id, demoReq1);
    this.premiumRequests.set(demoReq2.id, demoReq2);
  }

  // --- Users ---
  async findUserById(id: string): Promise<DbUser | null> {
    return this.users.get(id) || null;
  }

  async findUserByEmail(email: string): Promise<DbUser | null> {
    const normalized = email.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === normalized) return u;
    }
    return null;
  }

  async createUser(data: Omit<DbUser, "created_at" | "updated_at">): Promise<DbUser> {
    const now = new Date().toISOString();
    const user: DbUser = {
      ...data,
      email: data.email.toLowerCase().trim(),
      created_at: now,
      updated_at: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUserRole(userId: string, role: "FREE" | "PRO" | "ADMIN"): Promise<DbUser | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.role = role;
    user.updated_at = new Date().toISOString();
    return user;
  }

  async updateUserVerification(userId: string, verified: boolean): Promise<DbUser | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.email_verified = verified;
    user.updated_at = new Date().toISOString();
    return user;
  }

  async listAllUsers(): Promise<DbUser[]> {
    return Array.from(this.users.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  // --- Sessions ---
  async createSession(session: DbSession): Promise<DbSession> {
    this.sessions.set(session.token_hash, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<DbSession | null> {
    const session = this.sessions.get(tokenHash);
    if (!session) return null;
    if (new Date(session.expires_at).getTime() < Date.now()) {
      this.sessions.delete(tokenHash);
      return null;
    }
    session.last_active_at = new Date().toISOString();
    return session;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async deleteSessionsForUser(userId: string): Promise<void> {
    for (const [hash, sess] of this.sessions.entries()) {
      if (sess.user_id === userId) {
        this.sessions.delete(hash);
      }
    }
  }

  // --- Verification Tokens ---
  async createVerificationToken(token: DbVerificationToken): Promise<DbVerificationToken> {
    this.verificationTokens.set(token.id, token);
    return token;
  }

  async findValidVerificationToken(email: string, codeHash: string): Promise<DbVerificationToken | null> {
    const normEmail = email.toLowerCase().trim();
    const now = Date.now();
    for (const t of this.verificationTokens.values()) {
      if (
        t.email.toLowerCase() === normEmail &&
        t.code_hash === codeHash &&
        !t.used_at &&
        new Date(t.expires_at).getTime() > now
      ) {
        return t;
      }
    }
    return null;
  }

  async markVerificationTokenUsed(tokenId: string): Promise<void> {
    const t = this.verificationTokens.get(tokenId);
    if (t) {
      t.used_at = new Date().toISOString();
    }
  }

  // --- Subscriptions ---
  async findSubscriptionByUserId(userId: string): Promise<DbSubscription | null> {
    for (const sub of this.subscriptions.values()) {
      if (sub.user_id === userId && sub.status === "active") {
        return sub;
      }
    }
    return null;
  }

  async upsertSubscription(sub: DbSubscription): Promise<DbSubscription> {
    this.subscriptions.set(sub.id, sub);
    return sub;
  }

  // --- Designs & IDOR Protection ---
  async createDesign(design: DbDesign): Promise<DbDesign> {
    this.designs.set(design.id, design);
    return design;
  }

  async getDesignById(designId: string): Promise<DbDesign | null> {
    return this.designs.get(designId) || null;
  }

  async getDesignForUser(designId: string, userId: string): Promise<DbDesign | null> {
    const design = this.designs.get(designId);
    if (!design) return null;
    if (design.user_id !== userId && !design.is_public) {
      return null; // IDOR protected
    }
    return design;
  }

  async listDesignsForUser(userId: string): Promise<DbDesign[]> {
    const list: DbDesign[] = [];
    for (const d of this.designs.values()) {
      if (d.user_id === userId) {
        list.push(d);
      }
    }
    return list.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }

  async updateDesign(design: DbDesign): Promise<DbDesign> {
    design.updated_at = new Date().toISOString();
    this.designs.set(design.id, design);
    return design;
  }

  async deleteDesign(designId: string, userId: string): Promise<boolean> {
    const existing = this.designs.get(designId);
    if (!existing || existing.user_id !== userId) {
      return false; // IDOR check
    }
    this.designs.delete(designId);
    return true;
  }

  async listAllDesignsAdmin(): Promise<DbDesign[]> {
    return Array.from(this.designs.values()).sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  }

  // --- Design Versions ---
  async createDesignVersion(version: DbDesignVersion): Promise<DbDesignVersion> {
    this.designVersions.set(version.id, version);
    return version;
  }

  async listDesignVersions(designId: string): Promise<DbDesignVersion[]> {
    const list: DbDesignVersion[] = [];
    for (const v of this.designVersions.values()) {
      if (v.design_id === designId) {
        list.push(v);
      }
    }
    return list.sort((a, b) => b.version - a.version);
  }

  // --- Facilities ---
  async listActiveFacilities(): Promise<DbFacility[]> {
    return Array.from(this.facilities.values()).filter((f) => f.active);
  }

  async getFacilityById(id: string): Promise<DbFacility | null> {
    return this.facilities.get(id) || null;
  }

  async updateFacility(facility: DbFacility): Promise<DbFacility> {
    facility.updated_at = new Date().toISOString();
    this.facilities.set(facility.id, facility);
    return facility;
  }

  // --- Quotes ---
  async createQuote(quote: DbQuote): Promise<DbQuote> {
    this.quotes.set(quote.id, quote);
    return quote;
  }

  async getQuoteById(quoteId: string): Promise<DbQuote | null> {
    const direct = this.quotes.get(quoteId);
    if (direct) return direct;
    for (const q of this.quotes.values()) {
      if (q.quote_number === quoteId) return q;
    }
    return null;
  }

  async getQuoteForUser(quoteId: string, userId: string): Promise<DbQuote | null> {
    const q = await this.getQuoteById(quoteId);
    if (!q) return null;
    if (q.user_id !== userId) return null; // IDOR protected
    return q;
  }

  async listQuotesForUser(userId: string): Promise<DbQuote[]> {
    const list: DbQuote[] = [];
    for (const q of this.quotes.values()) {
      if (q.user_id === userId) {
        list.push(q);
      }
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async listAllQuotesAdmin(): Promise<DbQuote[]> {
    return Array.from(this.quotes.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  async updateQuoteStatus(quoteId: string, status: DbQuote["status"]): Promise<DbQuote | null> {
    const q = this.quotes.get(quoteId);
    if (!q) return null;
    q.status = status;
    q.updated_at = new Date().toISOString();
    return q;
  }

  // --- Orders ---
  async createOrder(order: DbOrder): Promise<DbOrder> {
    this.orders.set(order.id, order);
    return order;
  }

  async getOrderById(orderId: string): Promise<DbOrder | null> {
    return this.orders.get(orderId) || null;
  }

  async listOrdersForUser(userId: string): Promise<DbOrder[]> {
    const list: DbOrder[] = [];
    for (const ord of this.orders.values()) {
      if (ord.user_id === userId) {
        list.push(ord);
      }
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async listAllOrdersAdmin(): Promise<DbOrder[]> {
    return Array.from(this.orders.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  async updateOrderStatus(orderId: string, status: DbOrder["status"]): Promise<DbOrder | null> {
    const ord = this.orders.get(orderId);
    if (!ord) return null;
    ord.status = status;
    ord.updated_at = new Date().toISOString();
    return ord;
  }

  // --- Idempotency ---
  async getIdempotencyKey(key: string): Promise<DbIdempotencyKey | null> {
    const item = this.idempotencyKeys.get(key);
    if (!item) return null;
    if (new Date(item.expires_at).getTime() < Date.now()) {
      this.idempotencyKeys.delete(key);
      return null;
    }
    return item;
  }

  async setIdempotencyKey(item: DbIdempotencyKey): Promise<void> {
    this.idempotencyKeys.set(item.key, item);
  }

  // --- Security Audit Logs ---
  async logAuditEvent(event: Omit<DbAuditLog, "id" | "created_at">): Promise<void> {
    const id = `aud_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const record: DbAuditLog = {
      ...event,
      id,
      created_at: new Date().toISOString(),
    };
    this.auditLogs.unshift(record);
    if (this.auditLogs.length > 2000) {
      this.auditLogs.pop();
    }
  }

  async listAuditLogsAdmin(limit = 100): Promise<DbAuditLog[]> {
    return this.auditLogs.slice(0, limit);
  }

  // --- Premium Service Requests (BioArchitecture Studio Bespoke Development) ---
  async createPremiumRequest(data: Omit<DbPremiumRequest, "created_at" | "updated_at">): Promise<DbPremiumRequest> {
    const now = new Date().toISOString();
    const record: DbPremiumRequest = {
      ...data,
      created_at: now,
      updated_at: now,
    };
    this.premiumRequests.set(record.id, record);
    return record;
  }

  async listPremiumRequestsAdmin(): Promise<DbPremiumRequest[]> {
    return Array.from(this.premiumRequests.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  async listPremiumRequestsForUser(userId: string): Promise<DbPremiumRequest[]> {
    const list: DbPremiumRequest[] = [];
    for (const req of this.premiumRequests.values()) {
      if (req.user_id === userId) {
        list.push(req);
      }
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async getPremiumRequestById(id: string): Promise<DbPremiumRequest | null> {
    return this.premiumRequests.get(id) || null;
  }

  async updatePremiumRequestStatus(
    id: string,
    status: DbPremiumRequest["status"]
  ): Promise<DbPremiumRequest | null> {
    const req = this.premiumRequests.get(id);
    if (!req) return null;
    req.status = status;
    req.updated_at = new Date().toISOString();
    return req;
  }
}

export const db = new DatabaseEngine();
