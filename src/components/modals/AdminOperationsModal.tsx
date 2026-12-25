import React, { useEffect, useState } from "react";
import { Quote } from "../../types/design";
import { useAuth } from "../../auth/AuthContext";
import {
  Shield,
  X,
  RefreshCw,
  CheckCircle2,
  Clock,
  Truck,
  Eye,
  Building2,
  Users,
  FileText,
  AlertTriangle,
  Lock,
  Activity,
  ChevronRight,
  UserCheck,
  TrendingUp,
  Globe,
  BookOpen,
  Download,
  Copy,
  Check,
  DollarSign,
  Layers,
  Cpu,
  Compass,
  Sparkles,
  Mail,
} from "lucide-react";
import { getFacilityById } from "../../facilities/facilityData";
import { BioArchitectureServiceDesignView } from "../admin/BioArchitectureServiceDesignView";

interface AdminOperationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewEmail: (quote: Quote) => void;
}

type AdminTab = "metrics" | "orders" | "users" | "logs" | "premium_requests" | "service_design";

export const AdminOperationsModal: React.FC<AdminOperationsModalProps> = ({
  isOpen,
  onClose,
  onViewEmail,
}) => {
  const { user, isAdmin, secureFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("metrics");
  const [isLoading, setIsLoading] = useState(true);

  // Data states
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [premiumRequests, setPremiumRequests] = useState<any[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchAdminData = async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);

    try {
      // 1. Dashboard summary
      const dashRes = await secureFetch("/api/admin/dashboard");
      if (dashRes.ok) {
        const d = await dashRes.json();
        setDashboardData(d);
      }

      // 2. Orders / Quotes
      const ordRes = await secureFetch("/api/admin/orders");
      if (ordRes.ok) {
        const ords = await ordRes.json();
        setOrders(ords);
      }

      // 3. Users list
      const usrRes = await secureFetch("/api/admin/users");
      if (usrRes.ok) {
        const usrs = await usrRes.json();
        setUsers(usrs);
      }

      // 4. Audit logs
      const logRes = await secureFetch("/api/admin/audit-logs");
      if (logRes.ok) {
        const logs = await logRes.json();
        setAuditLogs(logs);
      }

      // 5. Premium Inquiries
      const premRes = await secureFetch("/api/admin/premium-requests");
      if (premRes.ok) {
        const prems = await premRes.json();
        setPremiumRequests(prems);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to load administrative data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAdminData();
    }
  }, [isOpen, isAdmin]);

  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await secureFetch(`/api/admin/orders/${orderId}/status`, {
        method: "POST",
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchAdminData();
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const handleUpdatePremiumStatus = async (requestId: string, newStatus: string) => {
    try {
      const res = await secureFetch(`/api/admin/premium-requests/${requestId}/status`, {
        method: "POST",
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchAdminData();
      }
    } catch (err) {
      console.error("Failed to update premium request status:", err);
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: "FREE" | "PRO" | "ADMIN") => {
    try {
      const res = await secureFetch("/api/admin/users/role", {
        method: "POST",
        body: JSON.stringify({ userId, role: newRole }),
      });
      if (res.ok) {
        fetchAdminData();
      }
    } catch (err) {
      console.error("Failed to update user role:", err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn">
      <div
        id="admin-operations-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-5xl max-h-[90vh] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">
                  Manufacturing Operations & Admin Console
                </h2>
                {isAdmin && (
                  <span className="text-[10px] bg-[#FF4D00]/20 text-[#FF4D00] font-mono px-2 py-0.5 rounded border border-[#FF4D00]/30 font-bold">
                    ADMIN PRIVILEGES ACTIVE
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Authoritative multi-facility routing, client fulfillment status, and security telemetry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={fetchAdminData}
                className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] transition-colors border border-[#333333]"
                title="Refresh Pipeline"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#FF4D00]" : ""}`} />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        {isAdmin && (
          <div className="flex border-b border-[#262626] bg-[#0F0F0F] px-5 gap-4 text-xs font-mono">
            <button
              onClick={() => setActiveTab("metrics")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "metrics"
                  ? "border-[#FF4D00] text-[#FF4D00]"
                  : "border-transparent text-[#737373] hover:text-[#F5F5F5]"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Pipeline Metrics</span>
            </button>

            <button
              onClick={() => setActiveTab("orders")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "orders"
                  ? "border-[#FF4D00] text-[#FF4D00]"
                  : "border-transparent text-[#737373] hover:text-[#F5F5F5]"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Quotes & Orders ({orders.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("premium_requests")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "premium_requests"
                  ? "border-emerald-400 text-emerald-400 bg-emerald-500/10 px-2 rounded-t"
                  : "border-transparent text-[#737373] hover:text-emerald-300"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Solicitudes Premium ({premiumRequests.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("users")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "users"
                  ? "border-[#FF4D00] text-[#FF4D00]"
                  : "border-transparent text-[#737373] hover:text-[#F5F5F5]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>User Accounts ({users.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("logs")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "logs"
                  ? "border-[#FF4D00] text-[#FF4D00]"
                  : "border-transparent text-[#737373] hover:text-[#F5F5F5]"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Security Audit Logs ({auditLogs.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("service_design")}
              className={`py-3 font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "service_design"
                  ? "border-cyan-400 text-cyan-400 bg-cyan-500/10 px-2.5 rounded-t"
                  : "border-transparent text-[#737373] hover:text-cyan-300"
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>bioarchitecturestudio.com Blueprint</span>
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
          {!isAdmin ? (
            <div className="py-16 text-center space-y-4 max-w-md mx-auto">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold font-mono uppercase text-[#F5F5F5]">
                Administrative Authorization Required
              </h3>
              <p className="text-xs text-[#A0A0A0] font-mono leading-relaxed">
                This manufacturing operations portal is restricted to authorized operations personnel.
                Ensure your session is signed into an account with <span className="text-[#FF4D00] font-bold">ADMIN</span> role.
              </p>
              <div className="p-3 bg-[#0F0F0F] border border-[#262626] rounded text-[11px] font-mono text-left space-y-1 text-[#737373]">
                <div>Current User: <span className="text-[#F5F5F5]">{user?.email || "Guest"}</span></div>
                <div>Assigned Role: <span className="text-amber-400 font-bold">{user?.role || "NONE"}</span></div>
                <div className="text-[10px] text-[#555] pt-1">Default demo admin: admin@spoongenerator.internal</div>
              </div>
            </div>
          ) : isLoading ? (
            <div className="text-center py-20 text-[#A0A0A0] font-mono text-sm uppercase tracking-wider flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#FF4D00]" />
              <span>Loading operational dataset...</span>
            </div>
          ) : activeTab === "metrics" ? (
            <div className="space-y-6">
              {/* Stat Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
                <div className="p-4 bg-[#0F0F0F] border border-[#262626] rounded">
                  <span className="text-[10px] text-[#737373] uppercase font-bold block">TOTAL QUOTES</span>
                  <span className="text-2xl font-bold text-[#F5F5F5]">{dashboardData?.metrics?.totalQuotes ?? orders.length}</span>
                  <span className="text-[11px] text-[#A0A0A0] block mt-0.5">Commercial requests</span>
                </div>
                <div className="p-4 bg-[#0F0F0F] border border-[#262626] rounded">
                  <span className="text-[10px] text-[#737373] uppercase font-bold block">CONFIRMED ORDERS</span>
                  <span className="text-2xl font-bold text-emerald-400">
                    {orders.filter((o) => o.status === "CONFIRMED" || o.status === "CNC_MILLING").length}
                  </span>
                  <span className="text-[11px] text-[#A0A0A0] block mt-0.5">In production pipeline</span>
                </div>
                <div className="p-4 bg-[#0F0F0F] border border-[#262626] rounded">
                  <span className="text-[10px] text-[#737373] uppercase font-bold block">REGISTERED USERS</span>
                  <span className="text-2xl font-bold text-[#FF4D00]">{users.length || 1}</span>
                  <span className="text-[11px] text-[#A0A0A0] block mt-0.5">
                    {users.filter((u) => u.role === "PRO").length} PRO commercial
                  </span>
                </div>
                <div className="p-4 bg-[#0F0F0F] border border-[#262626] rounded">
                  <span className="text-[10px] text-[#737373] uppercase font-bold block">COMMERCIAL GROSS</span>
                  <span className="text-2xl font-bold text-[#F5F5F5]">
                    ${orders.reduce((acc, curr) => acc + (curr.total_price || curr.pricing?.total || 0), 0).toFixed(0)}
                  </span>
                  <span className="text-[11px] text-emerald-400 block mt-0.5">USD authorized volume</span>
                </div>
              </div>

              {/* Facility Capacity Overview */}
              <div>
                <h4 className="text-xs font-bold font-mono uppercase tracking-wider text-[#A0A0A0] mb-3">
                  Fabrication Facility Load & CNC Queue
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { name: "SAFKER Maquinados CNC (Coacalco)", load: "42%", bed: "1800 x 450 x 75 mm", status: "ONLINE" },
                    { name: "Taller Maderero San Pablo (Tlalnepantla)", load: "28%", bed: "1200 x 300 x 60 mm", status: "ONLINE" },
                    { name: "CDMX Artisan Utensil Lab (Juárez)", load: "65%", bed: "800 x 250 x 50 mm", status: "OPTIMAL" },
                    { name: "Guadalajara Culinary Fab (Zapopan)", load: "15%", bed: "2400 x 600 x 90 mm", status: "AVAILABLE" },
                  ].map((fac, idx) => (
                    <div key={idx} className="p-3 bg-[#0F0F0F] border border-[#262626] rounded text-xs font-mono space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[#F5F5F5]">{fac.name}</span>
                        <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          {fac.status}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#737373]">
                        <span>Bed Capacity: {fac.bed}</span>
                        <span>Spindle Utilization: {fac.load}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeTab === "orders" ? (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <div className="text-center py-16 text-[#737373] font-mono text-xs uppercase">
                  No orders recorded in the pipeline yet.
                </div>
              ) : (
                orders.map((q) => {
                  const facility = getFacilityById(q.selectedFacilityId || q.facility_id);

                  return (
                    <div
                      key={q.id}
                      className="p-4 bg-[#0F0F0F] border border-[#262626] hover:border-[#FF4D00]/50 rounded flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#FF4D00] bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#333333]">
                            {q.quote_number || q.id}
                          </span>
                          <span className="text-xs text-[#F5F5F5] font-mono font-bold uppercase">
                            {q.customer?.fullName || q.customer_name || "Client Order"}
                          </span>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                            q.status === "CONFIRMED" || q.status === "CNC_MILLING"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          }`}>
                            {q.status}
                          </span>
                        </div>

                        <div className="text-xs text-[#A0A0A0] flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-mono">
                          <span>DESIGN: {q.design_id || q.designId}</span>
                          <span>QTY: {q.quantity || q.pricing?.quantity || 1} PCS</span>
                          <span>TIER: {q.service_level || q.pricing?.serviceLevel || "SMALL SERIES"}</span>
                          <span className="text-[#FF4D00] font-bold">
                            ${(q.total_price || q.pricing?.total || 0).toFixed(2)} USD
                          </span>
                        </div>

                        <div className="text-[11px] text-[#737373] flex items-center gap-1 font-mono">
                          <Building2 className="w-3 h-3 text-[#FF4D00]" />
                          <span>PARTNER: {facility ? facility.name : (q.facility_id || "SAFKER CNC")}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end md:self-center">
                        <select
                          value={q.status}
                          onChange={(e) => handleUpdateOrderStatus(q.id, e.target.value)}
                          className="bg-[#1C1C1C] border border-[#333333] text-xs font-mono text-[#F5F5F5] rounded px-2 py-1 focus:outline-none focus:border-[#FF4D00]"
                        >
                          <option value="PENDING_CONFIRMATION">PENDING_CONFIRMATION</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="CNC_MILLING">CNC_MILLING</option>
                          <option value="HAND_FINISHING">HAND_FINISHING</option>
                          <option value="DISPATCHED">DISPATCHED</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>

                        <button
                          onClick={() => onViewEmail(q)}
                          className="px-3 py-1 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] rounded text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors border border-[#333333] hover:border-[#FF4D00]/50"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#FF4D00]" />
                          <span>Email</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === "users" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="p-3 bg-[#0F0F0F] border border-[#262626] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#F5F5F5]">{u.email}</span>
                        {u.verified && (
                          <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1 py-0.2 rounded">VERIFIED</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#737373] mt-0.5">
                        Company: {u.company || "Independent"} | ID: {u.id}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#737373]">ROLE:</span>
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateUserRole(u.id, e.target.value as any)}
                        className="bg-[#1C1C1C] border border-[#333333] text-xs font-mono text-[#FF4D00] font-bold rounded px-2 py-1 focus:outline-none focus:border-[#FF4D00]"
                      >
                        <option value="FREE">FREE</option>
                        <option value="PRO">PRO</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === "premium_requests" ? (
            /* Premium Bespoke Inquiries Tab */
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#262626]">
                <div>
                  <h3 className="text-sm font-bold font-mono uppercase text-emerald-400 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <span>Cuestionarios de Desarrollo & Servicio Premium</span>
                  </h3>
                  <p className="text-xs text-[#A0A0A0] font-mono mt-0.5">
                    Solicitudes de desarrollo a medida, colecciones exclusivas para restaurantes/hoteles y fabricación digital especializada.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded-lg">
                  {premiumRequests.length} Solicitudes
                </span>
              </div>

              {premiumRequests.length === 0 ? (
                <div className="text-center py-16 text-[#737373] font-mono text-xs">
                  No hay solicitudes premium registradas actualmente.
                </div>
              ) : (
                <div className="space-y-3 font-mono">
                  {premiumRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 bg-[#0F0F0F] border border-emerald-500/30 rounded-xl space-y-3 hover:border-emerald-500/60 transition-colors shadow-sm"
                    >
                      {/* Top Bar: Code, Date & Status */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#222]">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-bold text-emerald-300 bg-emerald-950/60 px-2.5 py-0.5 rounded border border-emerald-500/40">
                            {req.request_number}
                          </span>
                          <span className="text-xs text-white font-bold">{req.full_name}</span>
                          {req.company && (
                            <span className="text-xs text-[#A0A0A0]">({req.company})</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-[#737373]">ESTADO:</span>
                          <select
                            value={req.status}
                            onChange={(e) => handleUpdatePremiumStatus(req.id, e.target.value)}
                            className={`text-xs font-bold rounded px-2.5 py-1 border transition-colors outline-none cursor-pointer ${
                              req.status === "COMPLETED"
                                ? "bg-emerald-950 text-emerald-300 border-emerald-500"
                                : req.status === "IN_PROGRESS"
                                ? "bg-amber-950 text-amber-300 border-amber-500"
                                : req.status === "PROPOSAL_SENT"
                                ? "bg-cyan-950 text-cyan-300 border-cyan-500"
                                : "bg-[#1C1C1C] text-slate-300 border-[#333]"
                            }`}
                          >
                            <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                            <option value="CONTACTED">CONTACTED</option>
                            <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="ARCHIVED">ARCHIVED</option>
                          </select>

                          <a
                            href={`mailto:${req.email}?subject=Re: Solicitud de Desarrollo Premium ${req.request_number} - BioArchitecture Studio`}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs flex items-center gap-1 transition-colors"
                            title="Responder por email directamente"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Contactar</span>
                          </a>
                        </div>
                      </div>

                      {/* Contact Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#A0A0A0]">
                        <div>
                          <span className="text-[#666]">Email: </span>
                          <span className="text-slate-200">{req.email}</span>
                        </div>
                        <div>
                          <span className="text-[#666]">Teléfono: </span>
                          <span className="text-slate-200">{req.phone || "No especificado"}</span>
                        </div>
                        <div>
                          <span className="text-[#666]">Ubicación: </span>
                          <span className="text-slate-200">{req.country || "No especificada"}</span>
                        </div>
                      </div>

                      {/* Service Types */}
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase text-[#737373]">Servicios Solicitados:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {req.service_types?.map((svc: string, i: number) => (
                            <span
                              key={i}
                              className="text-[11px] bg-emerald-950/40 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded"
                            >
                              • {svc}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Woods & Specs */}
                      {req.wood_preferences?.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[10px] uppercase text-[#737373]">Maderas de Interés:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {req.wood_preferences.map((w: string, i: number) => (
                              <span
                                key={i}
                                className="text-[11px] bg-amber-950/40 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded"
                              >
                                {w}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Project Meta Chips */}
                      <div className="flex flex-wrap gap-3 text-xs pt-1 border-t border-[#1C1C1C]">
                        <div>
                          <span className="text-[#666]">Escala: </span>
                          <span className="text-white font-bold">{req.scale_volume}</span>
                        </div>
                        <div>
                          <span className="text-[#666]">Presupuesto: </span>
                          <span className="text-amber-400 font-bold">{req.budget_range}</span>
                        </div>
                        <div>
                          <span className="text-[#666]">Plazo: </span>
                          <span className="text-emerald-400">{req.estimated_timeline}</span>
                        </div>
                        {req.design_name && (
                          <div>
                            <span className="text-[#666]">Diseño Vinculado: </span>
                            <span className="text-cyan-400 underline">{req.design_name}</span>
                          </div>
                        )}
                      </div>

                      {/* Brief */}
                      <div className="p-3 rounded-lg bg-[#080808] border border-[#222] text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {req.project_brief}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === "logs" ? (
            /* Audit Logs Tab */
            <div className="space-y-2 font-mono text-xs">
              {auditLogs.length === 0 ? (
                <div className="text-center py-16 text-[#737373]">No security audit logs recorded.</div>
              ) : (
                auditLogs.map((log, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-[#0F0F0F] border border-[#262626] rounded flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                          log.event?.includes("PREVENTED") || log.event?.includes("EXCEEDED")
                            ? "bg-red-500/20 text-red-300 border border-red-500/30"
                            : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                        }`}>
                          {log.event}
                        </span>
                        <span className="text-[#A0A0A0] text-[11px]">{log.actor_id || "anonymous"}</span>
                      </div>
                      {log.details && (
                        <div className="text-[11px] text-[#737373] truncate max-w-xl">
                          {typeof log.details === "object" ? JSON.stringify(log.details) : log.details}
                        </div>
                      )}
                    </div>

                    <div className="text-[10px] text-[#555] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* BioArchitecture Studio Service Design & Pro Business Model Tab */
            <BioArchitectureServiceDesignView />
          )}
        </div>
      </div>
    </div>
  );
};
