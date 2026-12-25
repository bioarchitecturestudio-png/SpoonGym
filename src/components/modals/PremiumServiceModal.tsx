import React, { useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { DesignState } from "../../types/design";
import { bubbleAudio } from "../../utils/bubbleAudio";
import { GoldenRatioLogo } from "../common/GoldenRatioLogo";
import {
  X,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Building2,
  Cpu,
  Layers,
  TreePine,
  Clock,
  DollarSign,
  Send,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Flame,
  FileCheck,
  Mail,
  Phone,
  User,
  Globe,
  Compass,
} from "lucide-react";

interface PremiumServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  design?: DesignState;
}

export const PremiumServiceModal: React.FC<PremiumServiceModalProps> = ({
  isOpen,
  onClose,
  design,
}) => {
  const { user, secureFetch } = useAuth();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Form State
  const [selectedServices, setSelectedServices] = useState<string[]>([
    "Colección Exclusiva de Vajilla & Cubiertos de Autor",
  ]);
  const [selectedWoods, setSelectedWoods] = useState<string[]>([
    "Nogal Negro Americano",
    "Arce Duro",
  ]);
  const [selectedFinishes, setSelectedFinishes] = useState<string[]>([
    "Aceite de nuez bio-prensado en frío",
    "Grabado láser de monograma / marca",
  ]);
  const [scaleVolume, setScaleVolume] = useState<string>("Serie Boutique (50-200 uds)");
  const [budgetRange, setBudgetRange] = useState<string>("$3,500 - $8,000 USD");
  const [estimatedTimeline, setEstimatedTimeline] = useState<string>("Estándar (1-2 meses)");
  const [attachCurrentDesign, setAttachCurrentDesign] = useState<boolean>(true);

  // Contact Info
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [company, setCompany] = useState(user?.company || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [projectBrief, setProjectBrief] = useState("");

  if (!isOpen) return null;

  const serviceCatalog = [
    {
      id: "cutlery_collection",
      title: "Colección Exclusiva de Vajilla & Cubiertos de Autor",
      desc: "Desarrollo formal completo de cubertería y vajilla personalizada para alta gastronomía (estrellas Michelin), hoteles boutique y proyectos residenciales de lujo.",
      icon: Flame,
      tag: "Hospitality & Dining",
    },
    {
      id: "custom_software_algorithms",
      title: "Desarrollo de Software CAD & Algoritmos a Medida",
      desc: "Personalización de motores paramétricos, scripts de cálculo geométrico, integración con Rhino/Grasshopper, plugins internos y herramientas web bio-arquitectónicas.",
      icon: Cpu,
      tag: "Computational CAD",
    },
    {
      id: "turnkey_fabrication",
      title: "Fabricación Digital Llave en Mano & Ebanistería de Precisión",
      desc: "Mecanizado CNC 4 y 5 ejes, desbaste adaptativo, selección rigurosa de maderas de grado patrimonial, acabados botánicos ecológicos y embalaje de autor.",
      icon: Layers,
      tag: "Digital Craftsmanship",
    },
    {
      id: "bio_consulting",
      title: "Consultoría Bio-Arquitectónica & Biomimética",
      desc: "Investigación morfológica, transferencia de principios biológicos a diseño industrial, análisis biomecánico de esfuerzos y ergonomía avanzada.",
      icon: Compass,
      tag: "Research & Innovation",
    },
  ];

  const woodSpeciesOptions = [
    "Nogal Negro Americano (Black Walnut)",
    "Arce Duro Canadiense (Hard Maple)",
    "Cerezo Europeo (Cherry)",
    "Roble Blanco (White Oak)",
    "Teca Birmana Certificada (Teak)",
    "Bambú Carbonizado de Alta Densidad",
    "Maderas Nativas / Rescate Sustentable",
  ];

  const finishOptions = [
    "Aceite de nuez bio-prensado en frío",
    "Cera virgen de abeja natural",
    "Pulido satinado grado alimentario NSF",
    "Grabado láser de monograma / marca",
    "Tratamiento hidrofóbico botánico",
  ];

  const volumeOptions = [
    "Prototipo de Autor (1-10 uds)",
    "Serie Boutique (20-100 uds)",
    "Producción a Escala (200-1000+ uds)",
    "Desarrollo Continuo de Software / Algoritmo",
  ];

  const budgetOptions = [
    "$1,500 - $3,500 USD (Prototipos o consultoría focalizada)",
    "$3,500 - $8,000 USD (Colección boutique o desarrollo medio)",
    "$8,000 - $20,000 USD (Producción completa o software especializado)",
    "$20,000+ USD (Proyectos a gran escala o institucionales)",
  ];

  const timelineOptions = [
    "Inmediato / Urgente (< 3 semanas)",
    "Estándar (1-2 meses)",
    "Mediano plazo (2-4 meses)",
    "Flexible / Fase de Investigación & Conceptualización",
  ];

  const toggleService = (title: string) => {
    bubbleAudio.playClick();
    setSelectedServices((prev) =>
      prev.includes(title) ? prev.filter((s) => s !== title) : [...prev, title]
    );
  };

  const toggleWood = (wood: string) => {
    bubbleAudio.playClick();
    setSelectedWoods((prev) =>
      prev.includes(wood) ? prev.filter((w) => w !== wood) : [...prev, wood]
    );
  };

  const toggleFinish = (finish: string) => {
    bubbleAudio.playClick();
    setSelectedFinishes((prev) =>
      prev.includes(finish) ? prev.filter((f) => f !== finish) : [...prev, finish]
    );
  };

  const handleNextStep = () => {
    bubbleAudio.playClick();
    setErrorMsg(null);
    if (currentStep === 1 && selectedServices.length === 0) {
      setErrorMsg("Por favor selecciona al menos un área o servicio de tu interés.");
      return;
    }
    if (currentStep === 4) {
      handleSubmit();
      return;
    }
    setCurrentStep((prev) => Math.min(4, prev + 1) as any);
  };

  const handlePrevStep = () => {
    bubbleAudio.playClick();
    setErrorMsg(null);
    setCurrentStep((prev) => Math.max(1, prev - 1) as any);
  };

  const handleSubmit = async () => {
    if (!fullName.trim() || !email.trim()) {
      setErrorMsg("Por favor ingresa al menos tu nombre completo y correo electrónico.");
      return;
    }
    if (projectBrief.trim().length < 10) {
      setErrorMsg("Por favor agrega una breve descripción de tu requerimiento o proyecto (mínimo 10 caracteres).");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const payload = {
        fullName,
        company,
        email,
        phone,
        country,
        serviceTypes: selectedServices,
        woodPreferences: selectedWoods,
        scaleVolume,
        budgetRange,
        estimatedTimeline,
        designId: attachCurrentDesign && design ? design.id : undefined,
        designName: attachCurrentDesign && design ? design.name : undefined,
        designStateSnapshot: attachCurrentDesign && design ? {
          name: design.name,
          presetId: design.presetId,
          parameters: design.parameters,
          stats: design.designStats,
        } : undefined,
        projectBrief: `${projectBrief}\n\n[Acabados solicitados: ${selectedFinishes.join(", ")}]`,
      };

      const res = await secureFetch("/api/premium-requests", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No fue posible procesar la solicitud.");
      }

      bubbleAudio.playSaveSuccess();
      setSubmittedRequestNumber(data.requestNumber);
      setCurrentStep(5);
    } catch (err: any) {
      bubbleAudio.playClick();
      setErrorMsg(err.message || "Error al conectar con el servidor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyRequestCode = () => {
    if (!submittedRequestNumber) return;
    bubbleAudio.playClick();
    navigator.clipboard.writeText(submittedRequestNumber);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[99992] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div
        id="premium-service-questionnaire-modal"
        className="bg-[#0B0F17] border border-emerald-500/30 w-full max-w-3xl rounded-2xl shadow-[0_10px_50px_rgba(16,185,129,0.15)] flex flex-col max-h-[92vh] overflow-hidden text-slate-100 font-sans"
      >
        {/* Header with BioArchitecture Studio Ecosystem Identity */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-gradient-to-r from-[#070A10] via-[#0E1626] to-[#0A1B18] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-black shadow-lg shadow-emerald-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">
                  Open Source Core • Desarrollos Premium
                </span>
                <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                  bioarchitecturestudio.com
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide mt-0.5 flex items-center gap-2">
                <span>Solicitar Desarrollo & Servicio Premium</span>
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors border border-white/10"
            title="Cerrar formulario"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Open Source Manifest Banner */}
        <div className="px-5 py-2.5 bg-emerald-950/40 border-b border-emerald-500/20 text-xs text-emerald-200/90 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-white">Filosofía de Acceso Abierto:</strong> Nuestra aplicación generadora CAD de cubiertos es{" "}
            <span className="text-emerald-300 font-semibold underline underline-offset-2">100% gratuita y de código abierto (MIT)</span>.
            Para estudios, marcas, restaurantes u hoteles que requieren desarrollos algorítmicos exclusivos, colecciones a medida o fabricación llave en mano con maderas de alta gama, diseñamos soluciones premium personalizadas.
          </p>
        </div>

        {/* Step Progress Bar (Steps 1-4) */}
        {currentStep < 5 && (
          <div className="px-5 pt-3 pb-2 bg-[#090D15] border-b border-white/5 flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center text-xs">
                {currentStep}
              </span>
              <span className="font-bold text-emerald-400">
                {currentStep === 1 && "Paso 1: Alcance del Servicio"}
                {currentStep === 2 && "Paso 2: Materiales & Especificaciones"}
                {currentStep === 3 && "Paso 3: Escala & Presupuesto"}
                {currentStep === 4 && "Paso 4: Datos de Contacto & Memoria"}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Paso {currentStep} de 4
            </div>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 custom-scrollbar flex-1">
          {errorMsg && (
            <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2 animate-shake">
              <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: SERVICE TYPES */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  ¿Qué tipo de desarrollo o servicio premium requiere tu proyecto?
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Selecciona una o más áreas para las que deseas asesoría o ejecución por parte del equipo de BioArchitecture Studio.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {serviceCatalog.map((svc) => {
                  const isSelected = selectedServices.includes(svc.title);
                  const Icon = svc.icon;
                  return (
                    <div
                      key={svc.id}
                      onClick={() => toggleService(svc.title)}
                      className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between group ${
                        isSelected
                          ? "bg-emerald-950/40 border-emerald-500 shadow-md shadow-emerald-500/10 text-white"
                          : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                            {svc.tag}
                          </span>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-400 text-black"
                                : "border-slate-700 bg-slate-800"
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5 mt-1">
                          <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${isSelected ? "text-emerald-400" : "text-slate-400 group-hover:text-emerald-400"}`} />
                          <h4 className="text-xs font-bold leading-snug">
                            {svc.title}
                          </h4>
                        </div>

                        <p className="text-[11px] text-slate-400 mt-2 leading-relaxed pl-7">
                          {svc.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: MATERIALS & TECHNICAL SPECS */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Especificaciones de Materiales, Ebanistería & Acabados
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Define las preferencias botánicas y tratamientos para las piezas físicas o la parametrización del algoritmo.
                </p>
              </div>

              {/* Wood Species */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <TreePine className="w-3.5 h-3.5" />
                  <span>Especies de Madera Noble Preferidas</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {woodSpeciesOptions.map((wood) => {
                    const isSelected = selectedWoods.includes(wood);
                    return (
                      <button
                        key={wood}
                        type="button"
                        onClick={() => toggleWood(wood)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          isSelected
                            ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-sm"
                            : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}
                        {wood}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Finishes */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tratamientos Superficiales & Grado Alimentario</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {finishOptions.map((fin) => {
                    const isSelected = selectedFinishes.includes(fin);
                    return (
                      <button
                        key={fin}
                        type="button"
                        onClick={() => toggleFinish(fin)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          isSelected
                            ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold shadow-sm"
                            : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}
                        {fin}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Technical Features & Capabilities Box */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                <div className="text-[11px] font-mono text-emerald-400 font-bold uppercase tracking-wider">
                  Estándares Técnicos de BioArchitecture Studio
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Todos los desarrollos premium incluyen validación dimensional ISO 2768-M, generación de sólidos B-Rep estancos (STEP/IGES), cálculo de volumen desplazado (mL), centro de gravedad y análisis de rigidez ante vectores de carga.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: SCALE, TIMELINE & BUDGET */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Escala de Producción, Plazos e Inversión Estimada
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Esto nos permite dimensionar el equipo de arquitectos, ebanistas y horas de máquina CNC dedicadas.
                </p>
              </div>

              {/* Scale / Volume */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Escala o Volumen Proyectado</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {volumeOptions.map((vol) => (
                    <button
                      key={vol}
                      type="button"
                      onClick={() => {
                        bubbleAudio.playClick();
                        setScaleVolume(vol);
                      }}
                      className={`p-3 text-left rounded-xl border text-xs transition-all flex items-center justify-between ${
                        scaleVolume === vol
                          ? "bg-blue-950/40 border-blue-500 text-blue-200 font-bold shadow-sm"
                          : "bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <span>{vol}</span>
                      {scaleVolume === vol && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Budget Range */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Rango de Presupuesto Estimado (USD)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {budgetOptions.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        bubbleAudio.playClick();
                        setBudgetRange(b);
                      }}
                      className={`p-3 text-left rounded-xl border text-xs transition-all flex items-center justify-between ${
                        budgetRange === b
                          ? "bg-amber-950/40 border-amber-500 text-amber-200 font-bold shadow-sm"
                          : "bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <span>{b}</span>
                      {budgetRange === b && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Plazo de Entrega Deseado</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {timelineOptions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        bubbleAudio.playClick();
                        setEstimatedTimeline(t);
                      }}
                      className={`p-3 text-left rounded-xl border text-xs transition-all flex items-center justify-between ${
                        estimatedTimeline === t
                          ? "bg-emerald-950/40 border-emerald-500 text-emerald-200 font-bold shadow-sm"
                          : "bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <span>{t}</span>
                      {estimatedTimeline === t && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: CONTACT & PROJECT BRIEF */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Información de Contacto & Memoria Descriptiva
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Déjanos tus datos de contacto para que un arquitecto de nuestro estudio revise los requerimientos y prepare la propuesta formal.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Nombre Completo *</label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="ej. Arq. Daniel Arsham / Chef Elena Reygadas"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Empresa / Estudio / Restaurante</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="ej. Rosetta Gastronomía / Atelier BioForm"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Correo Electrónico *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nombre@estudio.com"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Teléfono / WhatsApp</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+52 55 1234 5678"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">País & Ciudad de Destino / Operación</label>
                <div className="relative">
                  <Globe className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="ej. México / España / Estados Unidos / Chile"
                    className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* Link Current Design Checkbox */}
              {design && (
                <div
                  onClick={() => setAttachCurrentDesign(!attachCurrentDesign)}
                  className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between cursor-pointer hover:bg-emerald-950/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <FileCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        Vincular diseño actual en pantalla: "{design.name}"
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Longitud: {design.parameters.overallLength}mm • Ancho: {design.parameters.bowlWidth}mm • Material: {design.parameters.woodSpecies}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={attachCurrentDesign}
                    onChange={() => {}}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                </div>
              )}

              {/* Brief Textarea */}
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">
                  Memoria Descriptiva & Requerimientos del Proyecto *
                </label>
                <textarea
                  rows={4}
                  required
                  value={projectBrief}
                  onChange={(e) => setProjectBrief(e.target.value)}
                  placeholder="Describe la visión, cantidades, tipo de menú o instalación arquitectónica, fechas clave o particularidades técnicas..."
                  className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-emerald-500 outline-none resize-none"
                />
              </div>
            </div>
          )}

          {/* STEP 5: CONFIRMATION & RECEIPT */}
          {currentStep === 5 && (
            <div className="py-6 px-4 text-center space-y-5 max-w-lg mx-auto animate-fadeIn">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">
                  Solicitud Registrada Exitosamente
                </span>
                <h3 className="text-xl font-bold text-white mt-2">
                  ¡Gracias por contactar a BioArchitecture Studio!
                </h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Hemos recibido tu cuestionario de desarrollo premium. Un arquitecto principal de nuestro taller analizará los parámetros técnicos y se pondrá en contacto contigo dentro de las próximas 24 a 48 horas hábiles.
                </p>
              </div>

              {/* Reference Code Card */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-700 text-left space-y-2">
                <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                  Código Oficial de Solicitud:
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-mono font-bold text-emerald-300 tracking-wider">
                    {submittedRequestNumber}
                  </span>
                  <button
                    onClick={copyRequestCode}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 flex items-center gap-1.5 transition-colors border border-slate-600"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? "Copiado" : "Copiar"}</span>
                  </button>
                </div>
                <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Contacto directo: <strong>bioarchitecturestudio@gmail.com</strong></span>
                </div>
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                >
                  Regresar al Lienzo de Diseño
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        {currentStep < 5 && (
          <div className="p-4 border-t border-white/10 bg-[#090D15] flex items-center justify-between shrink-0">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrevStep}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-mono font-bold flex items-center gap-1.5 transition-colors border border-slate-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-transparent hover:bg-white/5 text-slate-400 hover:text-white text-xs font-mono transition-colors"
              >
                Cancelar
              </button>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleNextStep}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-black font-bold text-xs font-mono uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 active:scale-95"
            >
              {isSubmitting ? (
                <span>Enviando solicitud...</span>
              ) : currentStep === 4 ? (
                <>
                  <span>Enviar Solicitud Premium</span>
                  <Send className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Continuar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
