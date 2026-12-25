# SpoonGym — Generative spoon generator
## Ecosistema de Diseño Bio-Arquitectónico: Modelo Open Source & Desarrollos Premium

**Document Version:** 3.1.0-SPOONGYM  
**Application:** **SpoonGym** (Generative spoon generator)  
**Service Classification:** Computational Organic CAD/CAM, Open Source Utensil Engineering & Bespoke Studio Commissions  
**Primary Admin/Contact:** `bioarchitecturestudio@gmail.com`  
**License:** MIT License (Free & Open Source Core)  

---

### Table of Contents
1. [Visión Estratégica & Filosofía del Ecosistema](#1-visión-estratégica--filosofía-del-ecosistema)
2. [Service Design Management (SDM) Framework](#2-service-design-management-sdm-framework)
   - 2.1 Frontstage: Experiencia de Usuario & Lienzo Abierto
   - 2.2 Línea de Visibilidad: Cuestionario Interactivo de Contacto
   - 2.3 Backstage: Pipeline de Geometría Computacional & Base de Datos
   - 2.4 Procesos de Soporte: Red de Talleres de Ebanistería y CNC
3. [Especificación Técnica de la Aplicación Open Source](#3-especificación-técnica-de-la-aplicación-open-source)
   - 3.1 Motor Paramétrico & Herramientas de Concavidad Ovoide
   - 3.2 Telemetría Ergonómica, Volumen (mL) & Análisis FEA
   - 3.3 Exportaciones CAD/CAM Libres (STEP, IGES, OBJ, DXF, G-Code)
4. [Modelo de Negocio: Desarrollos Premium a Medida](#4-modelo-de-negocio-desarrollos-premium-a-medida)
   - 4.1 Colecciones Exclusivas de Vajilla & Cubiertos de Autor
   - 4.2 Desarrollo de Software CAD & Algoritmos a Medida
   - 4.3 Fabricación Digital Llave en Mano & Ebanistería de Precisión
   - 4.4 Consultoría Bio-Arquitectónica & Biomimética
   - 4.5 Cuestionario de Contacto & Código de Seguimiento (BIO-REQ-XXXXX)
5. [Consola Administrativa & Gestión de Solicitudes](#5-consola-administrativa--gestión-de-solicitudes)
6. [Hoja de Ruta para bioarchitecturestudio.com](#6-hoja-de-ruta-para-bioarchitecturestudiocom)

---

## 1. Visión Estratégica & Filosofía del Ecosistema

**SpoonGym** (*Generative spoon generator*) concibe el diseño como una simbiosis orgánica entre matemáticas de la naturaleza, computación biomimética y alta artesanía física.

### El Mandato de Código Abierto (Open Source)
La aplicación **SpoonGym** es **100% libre, gratuita, local-first y de código abierto bajo licencia MIT**. No existen muros de pago (paywalls), ni suscripciones mensuales forzadas, ni claves API requeridas para desbloquear funciones de generación paramétrica, refinamiento TopoMesh, cálculo de curvatura, mapa de calor ergonómico, asesor local o desbaste CNC.

### El Motor de Negocio: Desarrollos Premium
El modelo económico del estudio radica en **Desarrollos a Medida y Servicios de Alto Nivel** para marcas, restaurantes con estrella Michelin, hoteles boutique, residencias de lujo y firmas de arquitectura:
- **Colecciones de autor llave en mano** diseñadas desde cero con identidad exclusiva.
- **Desarrollo de software y algoritmos geométricos propios** (motores paramétricos, plugins Rhino/Grasshopper, módulos de análisis biomecánico).
- **Fabricación física de alta gama** con maderas nobles certificadas (nogal negro, arce duro, cerezo, roble blanco, teca), tolerancias mecánicas submilimétricas (ISO 2768-M) y aceites botánicos grado alimentario.

---

## 2. Service Design Management (SDM) Framework

```
[ FRONTSTAGE: Experiencia de Usuario 100% Libre ]
  • SpoonGym — Generative spoon generator (2D/3D WebGL local)
  • TopoMesh Density & Refinement, Edge Fillet/Chamfer y CNC Tabs
  • Mapa de Calor de Esfuerzos FEA y Cubicaje en mL
  • Exportación libre a STEP, IGES, OBJ, DXF y G-Code
  • Botón "✨ Solicitar Desarrollo Premium" en la barra superior
--------------------------------------------------------------------- [ Línea de Visibilidad ]
[ CUESTIONARIO INTERACTIVO & CONTACTO ]
  • Cuestionario estructurado por pasos (Alcance, Materiales, Escala, Presupuesto)
  • Generación inmediata de folio oficial (ej. BIO-REQ-10492)
  • Vinculación opcional del diseño activo en el lienzo
--------------------------------------------------------------------- [ Backstage ]
[ BACKSTAGE: Procesos de Ingeniería & Nube ]
  • Endpoint seguro POST /api/premium-requests
  • Consola de operaciones administrativas (AdminOperationsModal)
  • Evaluación geométrica y simulación de toolpaths CNC
  • Canal de comunicación directa vía bioarchitecturestudio@gmail.com
--------------------------------------------------------------------- [ Soporte & Ejecución ]
[ PROCESOS DE SOPORTE: Red de Talleres & Materiales ]
  • Talleres de ebanistería y fresado CNC 5-ejes (México, Europa, Norteamérica)
  • Cadena de suministro de maderas nobles con certificación FSC
  • Acabados artesanales con aceites orgánicos grado alimentario
```

---

## 3. Especificación Técnica de la Aplicación Open Source

### 3.1 Motor Paramétrico y Concavidad Ovoide
- **Curvatura Longitudinal (Vista Superior XY):** Curvas cúbicas Hermite y splines Bézier que definen el perfil perimetral, la transición del cuello y el pomo del mango.
- **Concavidad Ovoide (Vista Frontal XZ):** Entidad volumétrica definida por:
  $$\frac{(x - x_0)^2}{a^2 \cdot (1 + \kappa \cdot \frac{x - x_0}{a})^2} + \frac{(y - y_0)^2}{b^2} + \frac{(z - z_0)^2}{c^2} = 1$$
  - Permite desplazar el baricentro del cuenco y ajustar la inclinación ($\theta$) según la cinemática de la muñeca del comensal.

### 3.2 Formatos de Exportación Desbloqueados para la Comunidad
- **STEP / IGES B-Rep:** Para software industrial (Rhino, Fusion 360, SolidWorks, CATIA).
- **AutoCAD DXF (R12/2000):** Para corte láser, fresadoras CNC de 2D/3D y pantógrafos.
- **Malla OBJ de Alta Resolución:** Para renderizado 3D fotorrealista (Blender, Cinema4D, KeyShot).
- **G-Code 3 & 4 Ejes:** Códigos de fresado directo con parámetros de avance y velocidad calculados por especie de madera.

---

## 4. Modelo de Negocio: Desarrollos Premium a Medida

### 4.1 Líneas de Servicio Premium

1. **Colección Exclusiva de Vajilla & Cubiertos de Autor:**
   - Creación de piezas de servicio para alta gastronomía (restaurantes de autor, maridajes específicos).
   - Grabado láser monográfico, series numeradas, estuches de madera noble con sellos de lacre.

2. **Desarrollo de Software CAD y Algoritmos Paramétricos:**
   - Adaptación de motores geométricos a flujos de trabajo corporativos.
   - Scripts de Grasshopper y aplicaciones web dedicadas para marcas de diseño.

3. **Fabricación Digital Llave en Mano:**
   - Desbaste CNC adaptativo 5-ejes, pulido manual en múltiples pasos, curado al vacío con aceite orgánico de nuez.

4. **Consultoría Bio-Arquitectónica:**
   - Asesoramiento en morfologías celulares, biomimética estructural y eficiencia de material para arquitectura e interiores.

### 4.2 Cuestionario de Solicitud de Servicio Premium

Los clientes inician el proceso mediante el modal interactivo de 4 pasos:
- **Paso 1: Tipo de Desarrollo & Alcance:** Selección de servicios requeridos.
- **Paso 2: Especificaciones Materiales:** Maderas nobles (Nogal, Arce, Cerezo, Roble, Teca, Bambú), acabados biológicos y tolerancias.
- **Paso 3: Escala, Plazos & Presupuesto:** Volúmenes (1-10 uds, 20-100 uds, 200-1000+ uds) y rangos presupuestarios ($1.5k a $20k+ USD).
- **Paso 4: Datos de Contacto & Memoria:** Registro de cliente, opción de adjuntar diseño activo en pantalla y descripción de la memoria del proyecto.
- **Confirmación:** Folio oficial `BIO-REQ-XXXXX` y compromiso de respuesta en 24-48 horas.

---

## 5. Consola Administrativa & Gestión de Solicitudes

La consola de administración (`AdminOperationsModal`) integra la pestaña **"Solicitudes Premium"**:
- Visualización de todas las solicitudes enviadas con datos de contacto (email, teléfono, empresa, país).
- Estado del proyecto: `PENDING_REVIEW`, `CONTACTED`, `PROPOSAL_SENT`, `IN_PROGRESS`, `COMPLETED`, `ARCHIVED`.
- Botón de contacto directo por correo (`mailto:`) con asunto pre-configurado con el folio oficial.

---

## 6. Hoja de Ruta para bioarchitecturestudio.com

1. **Publicación del Repositorio Open Source:** Repositorio público bajo licencia MIT con documentación completa de la API y el motor geométrico.
2. **Promoción del Ecosistema:** Posicionamiento de `bioarchitecturestudio.com` como referente en diseño computacional orgánico.
3. **Atención de Consultorías Premium:** Gestión de solicitudes entrantes a través de `bioarchitecturestudio@gmail.com` y la consola administrativa.
