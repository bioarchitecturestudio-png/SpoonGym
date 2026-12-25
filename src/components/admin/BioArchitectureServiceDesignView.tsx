import React, { useState } from "react";
import {
  Globe,
  Download,
  Copy,
  Check,
  Layers,
  Cpu,
  Shield,
  FileCode,
  ArrowRight,
  TrendingUp,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Boxes,
  Flame,
  TreePine,
  DollarSign,
  Compass,
} from "lucide-react";
import { bubbleAudio } from "../../utils/bubbleAudio";

export const BioArchitectureServiceDesignView: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const fullMarkdownDoc = `# BIOARCHITECTURE STUDIO (bioarchitecturestudio.com)
## Ecosistema de Diseño Bio-Arquitectónico: Modelo Open Source & Desarrollos Premium

**Document Version:** 3.0.0-OPEN-ECOSYSTEM  
**Domain Authority:** bioarchitecturestudio.com  
**Service Classification:** Computational Organic CAD/CAM, Open Source Utensil Engineering & Bespoke Studio Commissions  
**Primary Contact:** bioarchitecturestudio@gmail.com  
**License:** Open Source (MIT License)  

---

### 1. Visión Estratégica & Filosofía del Ecosistema
BioArchitecture Studio concibe el diseño como una simbiosis entre naturaleza algorítmica, computación biomimética y alta ebanistería física. Nuestra aplicación generadora de cubiertos y vajilla orgánica es **100% libre, gratuita y de código abierto (Open Source / MIT License)** para democratizar el acceso al diseño paramétrico entre arquitectos, diseñadores, ebanistas y cocineros de todo el mundo.

El motor de negocio de **bioarchitecturestudio.com** no se basa en muros de pago de software, sino en **Desarrollos Premium y Servicios a Medida** para clientes que exigen el más alto nivel de personalización:
1. **Colecciones Exclusivas de Vajilla & Cubiertos de Autor:** Diseños a medida para restaurantes de alta cocina (estrellas Michelin), hoteles boutique y residencias privadas.
2. **Desarrollo de Software & Algoritmos CAD Propios:** Creación de motores paramétricos, scripts geométricos para Grasshopper/Rhino, herramientas de cálculo de esfuerzos y plugins web.
3. **Fabricación Digital Llave en Mano & Ebanistería de Precisión:** Fresado CNC multi-eje, selección de maderas nobles de rescate sostenible, aceites botánicos grado alimentario y empaque de autor.
4. **Consultoría Bio-Arquitectónica:** Investigación en biomimética estructural y morfologías biofílicas aplicadas a mobiliario y arquitectura.

---

### 2. Service Design Management (SDM) Framework
- **Frontstage:** Lienzo 2D/3D WebGL libre de cobro, herramientas de concavidad ovoide, mapa de calor de esfuerzos ergonómicos FEA, exportación directa a STEP, IGES, DXF y G-code.
- **Línea de Visibilidad:** Cuestionario interactivo de contacto y solicitud de desarrollos premium con generación de código de seguimiento único (BIO-REQ-XXXXX).
- **Backstage:** Pipeline computacional de curvas Hermite/NURBS, verificación de envolvente de máquina CNC, cálculo volumétrico en mililitros, panel de control administrativo de solicitudes.
- **Soporte & Ejecución:** Red regional de talleres y ebanisterías asociadas (México, Europa, EE.UU.), selección de maderas nobles con certificación FSC, trazabilidad logística.

---

### 3. Matriz de Servicios del Ecosistema

| Nivel | Modelo de Acceso | Alcance & Capacidades |
| :--- | :---: | :--- |
| **Generador CAD Core** | **100% Gratuito & Open Source (MIT)** | Acceso irrestricto a exportaciones CAD (STEP, IGES, OBJ, DXF, G-Code), curvas paramétricas, mapa de calor FEA y almacenamiento en la nube sin muros de pago. |
| **Colecciones Gastronómicas de Autor** | **Desarrollo Premium a Medida** | Diseño exclusivo de vajilla de degustación, cubertería ergonómica para menús maridados, grabado láser de monogramas y series numeradas. |
| **Desarrollo Algorítmico & Software CAD** | **Desarrollo Premium a Medida** | Adaptación de motores geométricos, desarrollo de módulos de cálculo FEA personalizados, automatización de toolpaths CNC para talleres industriales. |
| **Fabricación Digital & Llave en Mano** | **Producción Artesanal Especializada** | Fresado CNC 4 y 5 ejes, desbaste adaptativo, aceitado biológico de nuez grado alimentario, tolerancias ISO 2768-M y logística global. |

---

### 4. Endpoints y Arquitectura Técnica
- \`POST /api/premium-requests\` -> Envío seguro del cuestionario de desarrollo premium con generación de folio BIO-REQ-XXXXX.
- \`GET /api/admin/premium-requests\` -> Consulta y gestión de solicitudes en consola de operaciones administrativas.
- \`POST /api/admin/premium-requests/:id/status\` -> Transiciones de estado (PENDING_REVIEW, CONTACTED, PROPOSAL_SENT, IN_PROGRESS, COMPLETED).
- \`GET /api/subscriptions/status\` -> Retorna estado de código abierto (MIT) y acceso completo ilimitado a todas las funciones CAD.
`;

  const handleCopy = () => {
    bubbleAudio.playClick();
    navigator.clipboard.writeText(fullMarkdownDoc);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    bubbleAudio.playNectarDrop();
    const blob = new Blob([fullMarkdownDoc], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "BIOARCHITECTURE_STUDIO_ECOSYSTEM_BLUEPRINT.md";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-[#E2E8F0] font-sans pb-4">
      {/* Top Banner */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-[#0F172A] via-[#10221E] to-[#0F172A] border border-emerald-500/40 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[11px] font-bold border border-emerald-500/40">
              OPEN SOURCE ECOSYSTEM & BESPOKE SERVICES
            </span>
            <span className="text-xs font-mono text-slate-400">bioarchitecturestudio.com</span>
          </div>
          <h2 className="text-lg font-bold text-white font-mono tracking-tight flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-400" />
            Ecosistema de Diseño BioArchitecture Studio
          </h2>
          <p className="text-xs text-slate-300">
            Aplicación CAD 100% libre y de código abierto (MIT) impulsada por desarrollos premium a medida y fabricación artesanal de alta gama.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono font-bold text-slate-200 flex items-center gap-1.5 transition-all active:scale-95"
            title="Copiar especificación completa al portapapeles"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{copied ? "COPIADO" : "COPIAR MARKDOWN"}</span>
          </button>

          <button
            onClick={handleDownload}
            className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95"
            title="Descargar documento en formato Markdown"
          >
            <Download className="w-3.5 h-3.5" />
            <span>DESCARGAR .MD</span>
          </button>
        </div>
      </div>

      {/* 1. Value Proposition Cards: Open Source Core vs Premium Bespoke Services */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Open Source Core */}
        <div className="p-4 rounded-xl bg-[#0F172A]/90 border border-emerald-500/40 space-y-3 shadow-md">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                Core Gratuito & Libre
              </span>
              <h3 className="text-base font-bold text-white font-mono mt-1">OPEN SOURCE (MIT)</h3>
            </div>
            <span className="text-xl font-mono font-bold text-emerald-400">$0</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Todas las herramientas CAD, cálculos matemáticos y formatos de exportación están disponibles libremente para la comunidad sin muros de pago.
          </p>
          <ul className="text-xs space-y-1.5 text-slate-200">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Sólidos estancos STEP, IGES y OBJ</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Esculpido 3D y concavidad ovoide</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Códigos CNC G-Code y curvas Bézier</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Mapa de calor de esfuerzos FEA</li>
          </ul>
        </div>

        {/* Bespoke Tableware & Cutlery */}
        <div className="p-4 rounded-xl bg-gradient-to-b from-[#0F172A] to-[#12221D] border border-amber-500/40 relative space-y-3 shadow-lg">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono uppercase text-amber-400 font-bold bg-amber-950/60 px-2 py-0.5 rounded border border-amber-500/30">
                Servicio Premium
              </span>
              <h3 className="text-base font-bold text-amber-200 font-mono mt-1">COLECCIONES DE AUTOR</h3>
            </div>
            <span className="text-xs font-mono font-bold text-amber-300 bg-amber-950/80 px-2 py-1 rounded border border-amber-500/30">
              A Medida
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Diseño exclusivo para alta cocina, restaurantes con estrella Michelin, vajilla de degustación maridada y proyectos residenciales exclusivos.
          </p>
          <ul className="text-xs space-y-1.5 text-slate-200">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Morfología y ergonomía personalizada</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Maderas nobles de grado patrimonial</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Grabado láser de monogramas y marcas</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Fabricación llave en mano certificada</li>
          </ul>
        </div>

        {/* Custom CAD Algorithms & Architecture */}
        <div className="p-4 rounded-xl bg-gradient-to-b from-[#0F172A] to-[#131E33] border border-cyan-500/40 relative space-y-3 shadow-xl">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                Servicio Premium
              </span>
              <h3 className="text-base font-bold text-cyan-200 font-mono mt-1">SOFTWARE & ALGORITMOS</h3>
            </div>
            <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-950/80 px-2 py-1 rounded border border-cyan-500/30">
              Consultoría
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Desarrollo de software computacional específico, motores generativos a medida, integración con Rhino/Grasshopper y consultoría bio-arquitectónica.
          </p>
          <ul className="text-xs space-y-1.5 text-cyan-100">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Algoritmos biomiméticos a medida</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Simulación FEA y análisis biomecánico</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Integración con brazos robóticos y CNC</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Acompañamiento técnico directo</li>
          </ul>
        </div>
      </div>

      {/* 2. Service Design Management Blueprint Matrix */}
      <div className="p-5 rounded-xl bg-[#0B0F19] border border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider">
            Matriz de Gestión del Servicio (Service Design Blueprint)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono border-collapse">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-900/60 text-slate-300">
                <th className="p-3">Fase del Servicio</th>
                <th className="p-3">Frontstage (Experiencia de Usuario)</th>
                <th className="p-3">Backstage (Procesos Internos & Nube)</th>
                <th className="p-3">Procesos de Soporte & Alianzas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              <tr>
                <td className="p-3 font-bold text-emerald-400">1. Exploración & Diseño Libre</td>
                <td className="p-3">Lienzo 2D/3D WebGL, edición de puntos Bézier, concavidad ovoide, sin cobro ni restricciones.</td>
                <td className="p-3">Cálculo de curvatura analítica, cubicaje en mililitros, verificación de espesor de pared.</td>
                <td className="p-3">Servidores de alta disponibilidad, CDN global, librerías open source en GitHub.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-amber-400">2. Solicitud de Desarrollo Premium</td>
                <td className="p-3">Cuestionario interactivo por pasos para detallar alcance, maderas nobles, volumen y presupuesto.</td>
                <td className="p-3">Generación de folio único BIO-REQ-XXXXX, almacenamiento seguro en base de datos.</td>
                <td className="p-3">Recepción directa por el equipo de diseño y arquitectura de bioarchitecturestudio.com.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-cyan-400">3. Propuesta & Conceptualización</td>
                <td className="p-3">Reunión de alineación técnica, entrega de muestras CAD y renderizados fotorrealistas.</td>
                <td className="p-3">Parametrización de algoritmos dedicados, simulación estructural de esfuerzos FEA.</td>
                <td className="p-3">Reserva de lotes de madera noble con certificación de sustentabilidad FSC.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-purple-400">4. Fabricación & Entrega Llave en Mano</td>
                <td className="p-3">Seguimiento de producción con pase QR digital, entrega física con empaque de autor.</td>
                <td className="p-3">Generación de G-Code para CNC 5-ejes, supervisión de control de calidad ISO 2768-M.</td>
                <td className="p-3">Talleres de ebanistería asociados en México, Europa y Norteamérica con logística directa.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
