import React, { useState, useEffect } from "react";
import {
  CustomerInformation,
  DesignState,
  FabricationCenter,
  PricingBreakdown,
  Quote,
  ServiceLevel,
} from "../../types/design";
import { calculatePricing } from "../../commerce/pricingEngine";
import { recommendFabricationCenter } from "../../facilities/recommendationEngine";
import { FABRICATION_CENTERS, getFacilityById } from "../../facilities/facilityData";
import { useAuth } from "../../auth/AuthContext";
import { useDesignStore } from "../../state/useDesignStore";
import {
  ShoppingBag,
  X,
  CheckCircle2,
  Building2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Truck,
  Mail,
  FileCheck,
  ChevronRight,
  Star,
  MapPin,
  AlertTriangle,
  Lock,
  PackageCheck,
  Ruler,
} from "lucide-react";

interface QuoteWorkflowModalProps {
  isOpen: boolean;
  design: DesignState;
  onClose: () => void;
  onOrderCompleted: (quote: Quote, emailData?: any) => void;
}

export const QuoteWorkflowModal: React.FC<QuoteWorkflowModalProps> = ({
  isOpen,
  design,
  onClose,
  onOrderCompleted,
}) => {
  const { user, isPro, secureFetch } = useAuth();
  const fitToMachineBed = useDesignStore((state) => state.fitToMachineBed);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [quantity, setQuantity] = useState<number>(10);
  const [serviceLevel, setServiceLevel] = useState<ServiceLevel>("SMALL SERIES");
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>("fac_safker_coacalco");
  const [isRecommending, setIsRecommending] = useState<boolean>(false);
  const [recommendationResult, setRecommendationResult] = useState<any | null>(null);

  // Customer Form State
  const [customer, setCustomer] = useState<CustomerInformation>({
    fullName: "Chef Rodrigo Mendez",
    email: "rodrigo.mendez@restaurante-origen.mx",
    company: "Grupo Gastronómico Origen",
    phone: "+52 55 4912 8830",
    deliveryAddress: "Av. Paseo de la Reforma 222, Juárez, Cuauhtémoc, 06600 Ciudad de México, CDMX, Mexico",
    notes: "Laser engrave restaurant monogram 'ORIGEN 2026' on handle butt. Food safe organic walnut oil finish.",
  });

  useEffect(() => {
    if (user?.email) {
      setCustomer((prev) => ({
        ...prev,
        email: user.email,
        fullName: prev.fullName === "Chef Rodrigo Mendez" ? (user.company || user.email.split("@")[0]) : prev.fullName,
        company: user.company || prev.company,
      }));
    }
  }, [user]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [completedQuote, setCompletedQuote] = useState<Quote | null>(null);

  // Order Confirmation State
  const [isConfirmingOrder, setIsConfirmingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);
  const [orderConfirmationError, setOrderConfirmationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const pricing: PricingBreakdown = calculatePricing(design.parameters, quantity, serviceLevel, "USD");
  const selectedFacility = getFacilityById(selectedFacilityId) || FABRICATION_CENTERS[0];

  // CNC Machine Bed Envelope Verification
  const maxBedLength = selectedFacility.maximumDimensions?.lengthMm ?? 1800;
  const maxBedWidth = selectedFacility.maximumDimensions?.widthMm ?? 450;
  const maxBedThickness = selectedFacility.maximumDimensions?.thicknessMm ?? 75;
  const minBedLength = selectedFacility.minimumDimensions?.lengthMm ?? 100;

  const currentLength = design.parameters.overallLength || 180;
  const currentWidth = Math.max(design.parameters.maximumWidth || 44, design.parameters.bowlWidth || 44);
  const currentThickness = (design.parameters.handleThickness || 12) + (design.parameters.bowlDepth || 8);

  const dimensionalViolations: string[] = [];
  if (currentLength > maxBedLength) {
    dimensionalViolations.push(
      `Utensil length (${currentLength}mm) exceeds machine maximum span (${maxBedLength}mm).`
    );
  } else if (currentLength < minBedLength) {
    dimensionalViolations.push(
      `Utensil length (${currentLength}mm) is below minimum machine fixture span (${minBedLength}mm).`
    );
  }
  if (currentWidth > maxBedWidth) {
    dimensionalViolations.push(
      `Utensil width (${currentWidth}mm) exceeds machine bed envelope (${maxBedWidth}mm).`
    );
  }
  if (currentThickness > maxBedThickness) {
    dimensionalViolations.push(
      `Total thickness (${currentThickness}mm) exceeds CNC z-clearance (${maxBedThickness}mm).`
    );
  }

  const isDimensionallyFeasible = dimensionalViolations.length === 0;

  const handleAutoScaleToBed = () => {
    fitToMachineBed(maxBedLength, maxBedWidth, maxBedThickness);
    setSubmissionError(null);
  };

  const handleRunRecommendation = () => {
    setIsRecommending(true);
    setTimeout(() => {
      const rec = recommendFabricationCenter(design, quantity, serviceLevel);
      setRecommendationResult(rec);
      setSelectedFacilityId(rec.primaryCenter.id);
      setIsRecommending(false);
    }, 600);
  };

  const handleFinalSubmit = async () => {
    if (!isDimensionallyFeasible) {
      setSubmissionError(`Dimensional violation: ${dimensionalViolations.join(" ")}`);
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    const idempotencyKey = `idem_quo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const quotePayload = {
      designId: design.id,
      designVersion: design.version || 1,
      quantity,
      serviceLevel,
      facilityId: selectedFacilityId,
      customer,
      idempotencyKey,
      designState: design,
    };

    try {
      const res = await secureFetch("/api/quotes", {
        method: "POST",
        body: JSON.stringify(quotePayload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Server responded with status ${res.status}`);
      }

      const serverData = await res.json();
      const serverQuote = serverData.quote;
      const serverPricing = serverData.pricing || pricing;

      const formattedQuote: Quote = {
        id: serverQuote.quote_number || serverQuote.id,
        designId: design.id,
        designVersion: design.version,
        pricing: serverPricing,
        selectedFacilityId,
        customer,
        status: serverQuote.status || "PENDING_CONFIRMATION",
        createdAt: serverQuote.created_at || new Date().toISOString(),
        expiresAt: serverQuote.expires_at || new Date(Date.now() + 14 * 86400000).toISOString(),
      };

      setCompletedQuote(formattedQuote);
      setStep(5);
      onOrderCompleted(formattedQuote, serverData?.emailNotification);
    } catch (err: any) {
      console.warn("Server quote endpoint returned error:", err.message);
      setSubmissionError(err.message || "Failed to submit quote to manufacturing pipeline");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!completedQuote) return;
    setIsConfirmingOrder(true);
    setOrderConfirmationError(null);

    const idempotencyKey = `idem_ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await secureFetch("/api/orders/confirm", {
        method: "POST",
        body: JSON.stringify({
          quoteId: completedQuote.id,
          idempotencyKey,
          customerNotes: customer.notes,
          paymentMethod: "INVOICE_NET30",
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Failed to confirm order (${res.status})`);
      }

      const data = await res.json();
      setConfirmedOrder(data.order);
    } catch (e: any) {
      setOrderConfirmationError(e.message || "Order confirmation failed");
    } finally {
      setIsConfirmingOrder(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="quote-workflow-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-4xl max-h-[92vh] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">Custom Utensil Manufacturing Order</h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                DESIGN: <span className="text-[#FF4D00] font-mono font-bold">{design.id}</span> — {design.name}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Progress Bar */}
        {step < 5 && (
          <div className="px-6 py-2.5 bg-[#0F0F0F] border-b border-[#262626] flex items-center justify-between text-xs font-mono">
            <div className={`flex items-center gap-1.5 ${step >= 1 ? "text-[#FF4D00] font-bold" : "text-[#555555]"}`}>
              <span className="w-5 h-5 rounded-none bg-[#1C1C1C] border border-[#333333] flex items-center justify-center text-[10px]">1</span>
              <span className="uppercase tracking-wider">Scale & Service</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#444444]" />
            <div className={`flex items-center gap-1.5 ${step >= 2 ? "text-[#FF4D00] font-bold" : "text-[#555555]"}`}>
              <span className="w-5 h-5 rounded-none bg-[#1C1C1C] border border-[#333333] flex items-center justify-center text-[10px]">2</span>
              <span className="uppercase tracking-wider">Fabrication Center</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#444444]" />
            <div className={`flex items-center gap-1.5 ${step >= 3 ? "text-[#FF4D00] font-bold" : "text-[#555555]"}`}>
              <span className="w-5 h-5 rounded-none bg-[#1C1C1C] border border-[#333333] flex items-center justify-center text-[10px]">3</span>
              <span className="uppercase tracking-wider">Customer & Delivery</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#444444]" />
            <div className={`flex items-center gap-1.5 ${step >= 4 ? "text-[#FF4D00] font-bold" : "text-[#555555]"}`}>
              <span className="w-5 h-5 rounded-none bg-[#1C1C1C] border border-[#333333] flex items-center justify-center text-[10px]">4</span>
              <span className="uppercase tracking-wider">Pricing & Dispatch</span>
            </div>
          </div>
        )}

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {/* STEP 1: QUANTITY & SERVICE LEVEL */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold font-mono uppercase tracking-wider text-[#F5F5F5]">1. Production Volume & Tier</h3>
                <p className="text-xs text-[#A0A0A0] font-mono mt-0.5">
                  Select your intended batch quantity to unlock automated volume discounts
                </p>
              </div>

              {/* Quantity Options */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
                  Select Batch Quantity
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[1, 5, 10, 25, 50, 100].map((qty) => (
                    <button
                      key={qty}
                      onClick={() => setQuantity(qty)}
                      className={`p-3 rounded border flex flex-col items-center gap-1 transition-all ${
                        quantity === qty
                          ? "bg-[#FF4D00]/20 border-[#FF4D00] text-[#FF4D00] font-bold shadow-lg shadow-[#FF4D00]/10"
                          : "bg-[#0F0F0F] border-[#262626] text-[#A0A0A0] hover:bg-[#1A1A1A] hover:text-[#F5F5F5]"
                      }`}
                    >
                      <span className="text-base font-mono font-bold">{qty}</span>
                      <span className="text-[10px] font-mono uppercase text-[#737373]">
                        {qty === 1 ? "Bespoke" : qty < 25 ? "Small Series" : "Bulk Batch"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Service Level Options */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
                  Manufacturing Service Level
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    {
                      id: "CUSTOM",
                      name: "Artisan Heirloom (Custom)",
                      desc: "Hand-finished multi-stage botanical oil & beeswax buffing. Presentation gift crate with wax seal.",
                      multiplier: "1.6x",
                    },
                    {
                      id: "SMALL SERIES",
                      name: "Craft Series (Small Batch)",
                      desc: "5-axis CNC roughing + artisan master carver hand detailing. Food safe mineral oil soak.",
                      multiplier: "1.25x",
                    },
                    {
                      id: "PROFESSIONAL",
                      name: "Culinary Pro (NSF Standard)",
                      desc: "Sanitary rounded radii, high-durability kiln dried hardwood, NSF food-safe oil dip.",
                      multiplier: "1.1x",
                    },
                    {
                      id: "INDUSTRIAL",
                      name: "Industrial & Brewery Bulk",
                      desc: "Continuous CNC carving, vacuum tank saturation, palletized bulk freight.",
                      multiplier: "0.95x",
                    },
                  ].map((lvl) => (
                    <div
                      key={lvl.id}
                      onClick={() => setServiceLevel(lvl.id as ServiceLevel)}
                      className={`p-3.5 rounded border cursor-pointer flex flex-col justify-between transition-all ${
                        serviceLevel === lvl.id
                          ? "bg-[#FF4D00]/10 border-[#FF4D00] ring-1 ring-[#FF4D00]"
                          : "bg-[#0F0F0F] border-[#262626] hover:border-[#FF4D00]/50 hover:bg-[#1A1A1A]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-bold text-[#F5F5F5] font-mono text-sm uppercase">{lvl.name}</h4>
                          <span className="text-[10px] font-mono font-bold text-[#FF4D00] bg-[#1C1C1C] px-1.5 py-0.5 rounded border border-[#333333]">
                            {lvl.multiplier}
                          </span>
                        </div>
                        <p className="text-xs text-[#A0A0A0] leading-relaxed font-mono">{lvl.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: BASE FABRICATION FACILITY (SAFKER SOLUCIONES) */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold font-mono uppercase tracking-wider text-[#F5F5F5]">
                    2. Base Fabrication Center: SAFKER Soluciones
                  </h3>
                  <p className="text-xs text-[#A0A0A0] font-mono mt-0.5">
                    Official base digital manufacturing atelier in Coacalco, Estado de México
                  </p>
                </div>

                <button
                  onClick={handleRunRecommendation}
                  disabled={isRecommending}
                  className="flex items-center gap-2 px-3.5 py-1.5 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider shadow transition-all active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isRecommending ? "Verifying Specs..." : "VERIFY MACHINE FIT"}</span>
                </button>
              </div>

              {/* Recommendation Highlight Card */}
              {recommendationResult && (
                <div
                  id="recommendation-match-banner"
                  className="bg-[#0F0F0F] border border-[#FF4D00] rounded p-4 space-y-2.5 animate-fadeIn"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-none bg-[#FF4D00] animate-pulse"></span>
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#FF4D00]">
                        Verified Machine Fit ({recommendationResult.primaryMatchScore}% Alignment)
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[#A0A0A0]">
                      Lead Time: 3-5 days (prototype) / 7-10 days (series)
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-[#F5F5F5] font-mono uppercase">
                    {recommendationResult.primaryCenter.name} ({recommendationResult.primaryCenter.city}, {recommendationResult.primaryCenter.country})
                  </h4>

                  <ul className="text-xs text-[#A0A0A0] space-y-1 font-mono">
                    {recommendationResult.matchReasons.map((reason: string, i: number) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-[#FF4D00] shrink-0" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Base Facility Directory Card */}
              <div className="space-y-2.5">
                <span className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
                  Designated Base Fabricator for Quoting
                </span>
                <div className="grid grid-cols-1 gap-3">
                  {FABRICATION_CENTERS.map((center) => {
                    const isSelected = selectedFacilityId === center.id || true;

                    return (
                      <div
                        key={center.id}
                        onClick={() => setSelectedFacilityId(center.id)}
                        className={`p-4 rounded border cursor-pointer flex flex-col justify-between transition-all ${
                          isSelected
                            ? "bg-[#FF4D00]/10 border-[#FF4D00] ring-1 ring-[#FF4D00]"
                            : "bg-[#0F0F0F] border-[#262626] hover:border-[#FF4D00]/50 hover:bg-[#1A1A1A]"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm font-bold font-mono uppercase text-[#F5F5F5] flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-[#FF4D00]" />
                              {center.name}
                              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                                BASE CERTIFIED
                              </span>
                            </span>
                            <span className="text-[10px] font-mono text-[#A0A0A0] bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#333333]">
                              {center.country}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[#737373] font-mono mb-2.5">
                            <MapPin className="w-3.5 h-3.5 text-[#FF4D00]" />
                            <span>{center.city}, {center.state}, {center.country}</span>
                            <span className="text-[#444]">•</span>
                            <span>{center.contact?.email}</span>
                            <span className="text-[#444]">•</span>
                            <span>{center.contact?.phone}</span>
                          </div>

                          <p className="text-xs text-[#CCCCCC] leading-relaxed font-mono mb-3 bg-[#0C0C0C] p-2.5 rounded border border-[#222]">
                            {center.publicDescription}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono mb-2">
                            <div className="p-2 bg-[#121212] rounded border border-[#222]">
                              <span className="text-[#FF4D00] font-bold block mb-1">Equipment Capabilities:</span>
                              <ul className="text-[#A0A0A0] space-y-0.5 text-[11px]">
                                {center.equipmentCapabilities.map((eq, i) => (
                                  <li key={i} className="flex items-center gap-1">
                                    <span className="text-[#FF4D00]">•</span> {eq}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div className="p-2 bg-[#121212] rounded border border-[#222]">
                              <span className="text-[#FF4D00] font-bold block mb-1">Finishing Protocols:</span>
                              <ul className="text-[#A0A0A0] space-y-0.5 text-[11px]">
                                {center.finishingCapabilities.map((fin, i) => (
                                  <li key={i} className="flex items-center gap-1">
                                    <span className="text-[#FF4D00]">•</span> {fin}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 mt-1 border-t border-[#262626] flex items-center justify-between text-xs font-mono text-[#737373]">
                          <span>MACHINE BED: {center.maximumDimensions.lengthMm} × {center.maximumDimensions.widthMm} MM</span>
                          <span className="text-[#FF4D00] font-bold uppercase">{center.capacityProfile} CAPACITY</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: CUSTOMER & DELIVERY INFORMATION */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold font-mono uppercase tracking-wider text-[#F5F5F5]">3. Recipient & Freight Details</h3>
                <p className="text-xs text-[#A0A0A0] font-mono mt-0.5">
                  Provide commercial contact and destination coordinates for final crating
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">Contact Full Name</label>
                  <input
                    type="text"
                    value={customer.fullName}
                    onChange={(e) => setCustomer({ ...customer, fullName: e.target.value })}
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">Work Email Address</label>
                  <input
                    type="email"
                    value={customer.email}
                    onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">Organization / Restaurant</label>
                  <input
                    type="text"
                    value={customer.company || ""}
                    onChange={(e) => setCustomer({ ...customer, company: e.target.value })}
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">Phone Number</label>
                  <input
                    type="tel"
                    value={customer.phone || ""}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">Delivery Street Address</label>
                  <input
                    type="text"
                    value={customer.deliveryAddress}
                    onChange={(e) => setCustomer({ ...customer, deliveryAddress: e.target.value })}
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-[#737373] font-mono font-bold uppercase text-[10px]">
                    Custom Inscription / Engraving Notes
                  </label>
                  <textarea
                    rows={2}
                    value={customer.notes || ""}
                    onChange={(e) => setCustomer({ ...customer, notes: e.target.value })}
                    placeholder="Laser engraving text, specific grain orientation, packaging instructions..."
                    className="w-full bg-[#0F0F0F] border border-[#333333] rounded p-2.5 text-[#F5F5F5] font-mono focus:outline-none focus:border-[#FF4D00]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: TRANSPARENT PRICING & CONFIRMATION DISPATCH */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-bold font-mono uppercase tracking-wider text-[#F5F5F5]">4. Cost Breakdown & Summary</h3>
                <p className="text-xs text-[#A0A0A0] font-mono mt-0.5">
                  Review production economics before final electronic dispatch
                </p>
              </div>

              {/* Order Overview Card */}
              <div className="bg-[#0F0F0F] rounded p-4 border border-[#333333] grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
                <div>
                  <span className="text-[#737373] block text-[10px] uppercase font-bold">DESIGN ID</span>
                  <span className="text-[#FF4D00] font-bold">{design.id}</span>
                </div>
                <div>
                  <span className="text-[#737373] block text-[10px] uppercase font-bold">QUANTITY</span>
                  <span className="text-[#F5F5F5] font-bold">{pricing.quantity} units</span>
                </div>
                <div>
                  <span className="text-[#737373] block text-[10px] uppercase font-bold">SERVICE TIER</span>
                  <span className="text-[#F5F5F5] font-bold">{pricing.serviceLevel}</span>
                </div>
                <div>
                  <span className="text-[#737373] block text-[10px] uppercase font-bold">FACILITY</span>
                  <span className="text-[#F5F5F5] truncate block font-bold">{selectedFacility.name}</span>
                </div>
              </div>

              {quantity >= 25 && !isPro && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded flex items-start gap-2.5 text-xs font-mono text-amber-300">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <span className="font-bold">PRO Quota Notice:</span> Orders of 25+ commercial units require an active PRO membership or elevated production quota. Free tier users are limited to prototyping and small runs.
                  </div>
                </div>
              )}

              {/* Machine Envelope Status / Auto-Fix Card */}
              {!isDimensionallyFeasible && (
                <div className="p-3.5 bg-red-950/40 border border-red-500/50 rounded-lg space-y-2 text-xs font-mono text-red-200">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 font-bold text-red-400">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                      <span className="uppercase tracking-wider">Physical CNC Machine Envelope Exceeded</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoScaleToBed}
                      className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-[11px] font-mono flex items-center gap-1.5 transition-all shadow"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Auto-Scale to Machine Bed</span>
                    </button>
                  </div>
                  <ul className="text-[11px] text-red-300 space-y-0.5 list-disc list-inside">
                    {dimensionalViolations.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                  <p className="text-[10px] text-slate-400">
                    Click "Auto-Scale to Machine Bed" to scale the geometry proportionally to fit {selectedFacility.name}'s {maxBedLength}mm gantry envelope.
                  </p>
                </div>
              )}

              {submissionError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded flex items-start justify-between gap-2.5 text-xs font-mono text-red-300">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-400" />
                    <div>
                      <span className="font-bold">Transmission Error:</span> {submissionError}
                    </div>
                  </div>
                  {(submissionError.includes("Dimensional violation") || submissionError.includes("exceeds")) && (
                    <button
                      type="button"
                      onClick={handleAutoScaleToBed}
                      className="shrink-0 px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-[10px] font-mono flex items-center gap-1"
                    >
                      <Ruler className="w-3 h-3" />
                      <span>Auto-Fix Dimensions</span>
                    </button>
                  )}
                </div>
              )}

              {/* Line items pricing table */}
              <div className="bg-[#0F0F0F] rounded p-4 border border-[#333333] space-y-2 text-xs font-mono">
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Base Geometry Setup:</span>
                  <span>${(pricing?.baseDesignCost ?? 0).toFixed(2)} USD</span>
                </div>
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Solid Timber Stock ({design.parameters.overallLength}mm span):</span>
                  <span>${(pricing?.materialCost ?? 0).toFixed(2)} USD</span>
                </div>
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>CNC 3D Toolpath Carving ({pricing?.serviceLevel ?? "ARTISAN"}):</span>
                  <span>${(pricing?.fabricationCost ?? 0).toFixed(2)} USD</span>
                </div>
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Hand Finishing & Food-Safe Oil Buff:</span>
                  <span>${(pricing?.finishingCost ?? 0).toFixed(2)} USD</span>
                </div>
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Protective Crate Packaging:</span>
                  <span>${(pricing?.packagingCost ?? 0).toFixed(2)} USD</span>
                </div>

                {(pricing?.volumeDiscountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-[#FF4D00] font-bold pt-1 border-t border-[#262626]">
                    <span>Volume Discount ({pricing?.volumeDiscountPercentage ?? 0}%):</span>
                    <span>-${(pricing?.volumeDiscountAmount ?? 0).toFixed(2)} USD</span>
                  </div>
                )}

                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Insured Express Freight:</span>
                  <span>${(pricing?.estimatedDeliveryCost ?? 0).toFixed(2)} USD</span>
                </div>
                <div className="flex justify-between text-[#A0A0A0]">
                  <span>Taxes (Estimated 8%):</span>
                  <span>${(pricing?.estimatedTaxes ?? 0).toFixed(2)} USD</span>
                </div>

                <div className="flex justify-between items-center text-sm font-bold text-[#F5F5F5] pt-3 border-t border-[#333333]">
                  <div className="flex flex-col">
                    <span className="uppercase">Total Cost ({pricing?.quantity ?? 1} units):</span>
                    <span className="text-[11px] font-normal text-[#737373]">
                      Unit Price: ${(pricing?.unitPrice ?? 0).toFixed(2)} USD / piece
                    </span>
                  </div>
                  <span className="text-xl text-[#FF4D00] font-mono font-bold">${(pricing?.total ?? 0).toFixed(2)} USD</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: ORDER SUCCESS & FORMAL PRODUCTION CONFIRMATION */}
          {step === 5 && completedQuote && (
            <div className="py-6 px-4 text-center space-y-5 animate-fadeIn">
              <div className="w-16 h-16 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] mx-auto shadow-lg">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-xl font-bold font-mono uppercase tracking-wide text-[#F5F5F5]">
                  {confirmedOrder ? "Manufacturing Order Locked & Scheduled!" : "Commercial Quote Issued Successfully"}
                </h3>
                <p className="text-xs text-[#A0A0A0] font-mono mt-1 max-w-md mx-auto">
                  Reference: <span className="text-[#FF4D00] font-mono font-bold">{confirmedOrder?.id || completedQuote.id}</span>
                  {confirmedOrder?.tracking_code && (
                    <span className="ml-2 text-emerald-400 font-bold">| Track: {confirmedOrder.tracking_code}</span>
                  )}
                </p>
              </div>

              {orderConfirmationError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded max-w-lg mx-auto text-xs font-mono text-red-300">
                  <span className="font-bold">Confirmation Error:</span> {orderConfirmationError}
                </div>
              )}

              <div className="bg-[#0F0F0F] border border-[#333333] rounded p-4 max-w-lg mx-auto text-left text-xs font-mono space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#737373]">Status:</span>
                  <span className={`font-bold ${confirmedOrder ? "text-emerald-400" : "text-amber-400"}`}>
                    {confirmedOrder ? confirmedOrder.status : completedQuote.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#737373]">Customer:</span>
                  <span className="text-[#F5F5F5] font-bold">{completedQuote.customer.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#737373]">Company:</span>
                  <span className="text-[#F5F5F5]">{completedQuote.customer.company || "Independent"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#737373]">Destination:</span>
                  <span className="text-[#F5F5F5] truncate max-w-[260px]">{completedQuote.customer.deliveryAddress}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#737373]">Fabrication Facility:</span>
                  <span className="text-[#F5F5F5] font-bold">{selectedFacility.name}</span>
                </div>
                <div className="flex justify-between border-t border-[#262626] pt-2">
                  <span className="text-[#737373]">Authorized Investment:</span>
                  <span className="text-[#FF4D00] font-bold text-sm">
                    ${(completedQuote.pricing?.total ?? 0).toFixed(2)} USD
                  </span>
                </div>
                {confirmedOrder && (
                  <div className="flex justify-between bg-emerald-950/40 p-2 rounded border border-emerald-800/40 text-emerald-300 text-[11px]">
                    <span>Commercial Terms:</span>
                    <span className="font-bold">{confirmedOrder.payment_method || "INVOICE_NET30"}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {!confirmedOrder ? (
                  <button
                    onClick={handleConfirmOrder}
                    disabled={isConfirmingOrder}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded text-xs font-mono uppercase tracking-wider shadow-lg flex items-center gap-2 transition-all"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>{isConfirmingOrder ? "CONFIRMING..." : "CONFIRM PRODUCTION ORDER (NET-30)"}</span>
                  </button>
                ) : (
                  <div className="px-4 py-2 bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 rounded text-xs font-mono font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ORDER SENT TO CNC QUEUE</span>
                  </div>
                )}
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] font-bold rounded text-xs font-mono uppercase tracking-wider border border-[#333333] transition-all"
                >
                  Return to Studio
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        {step < 5 && (
          <div className="p-4 border-t border-[#333333] bg-[#0F0F0F] flex items-center justify-between">
            {step > 1 ? (
              <button
                onClick={() => setStep((s) => (s - 1) as any)}
                className="px-4 py-2 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] rounded text-xs font-mono font-bold uppercase tracking-wider transition-colors border border-[#333333]"
              >
                Previous Step
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                onClick={() => setStep((s) => (s + 1) as any)}
                className="px-5 py-2 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shadow"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleFinalSubmit}
                disabled={isSubmitting || !isDimensionallyFeasible}
                className="px-6 py-2.5 bg-[#FF4D00] hover:bg-[#FF6622] disabled:opacity-50 disabled:cursor-not-allowed text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-lg shadow-[#FF4D00]/20"
              >
                <FileCheck className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? "TRANSMITTING..."
                    : !isDimensionallyFeasible
                    ? "MACHINE ENVELOPE EXCEEDED"
                    : "SUBMIT ORDER & REQUEST QUOTE"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
