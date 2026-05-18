# Project Apex - Contexto Maestro

## 1. Visión del Proyecto
**Project Apex** no es una simple aplicación web; es una suite de gestión de alta gama diseñada para la **Fuente de Soda Festival**. El objetivo es reemplazar sistemas obsoletos por una experiencia de "Lujo Silencioso" que optimice la logística operativa y blindé la seguridad financiera.

* **Target:** Gestión Gastronómica de Élite.
* **Valor del Software:** $100,000 USD (Estándar de calidad Apple/Tesla).

---

## 2. ADN Visual (The Apex Look)
El diseño debe seguir estrictamente estas reglas editoriales:
* **Paleta de Colores:** 'Dark Luxury'. Fondo principal `#050505`. Contrastes en blanco hueso y oro pálido. 
* **Tipografía:** * *Cormorant Garamond (Serif):* Títulos monumentales, montos de dinero y elementos de distinción.
    * *Inter (Sans):* Datos técnicos, etiquetas de sistema y tablas operativas.
* **Inmersión:** Uso extensivo de `framer-motion` para animaciones cinemáticas, efectos de profundidad 3D (parallax con mouse) y revelados de máscara (Exposure Reveal).

---

## 3. Arquitectura Técnica
El sistema opera actualmente bajo una arquitectura descentralizada pero sincronizada:

* **Global State Bridge:** Sincronización en tiempo real mediante un motor basado en `localStorage` (llave: `apex_tables`). Esto permite que el módulo de Garzones y Administración se comuniquen instantáneamente sin latencia de red.
* **Framework:** Next.js 14+ (App Router).
* **Librerías Core:** `framer-motion` (animación), `lucide-react` (iconografía minimalista), `Tailwind CSS`.

---

## 4. Módulos Implementados y Lógica de Negocio

### A. Mapa de Garzones (Experiencia de Usuario)
* **Anexado Inteligente:** Gestión de productos por estado (`status: 'pending' | 'sent'`). Al enviar a cocina, solo se procesan los nuevos, manteniendo el historial de la mesa.
* **Heatmap Táctico:** Las mesas cambian de color dinámicamente según el tiempo de espera (Timer) para alertar retrasos en el servicio.
* **Smart Upselling:** Lógica de maridaje que resalta productos (ej. vinos o cervezas) según el plato principal seleccionado.

### B. Administración y Caja (Financial Intelligence)
* **The Vault (Arqueo Ciego):** Interfaz cinematográfica de cierre de caja donde el cajero declara billete por billete sin conocer el saldo del sistema.
* **Sync Dashboard:** Vista operativa fiel al sistema anterior pero mejorada, mostrando ID de comanda, hora de inicio, mesa, garzón responsable y total real sincronizado.
* **Business Intelligence:** Widgets de Staff ROI (quién genera más ingresos) y Star Products (productos más vendidos con tendencia).

---

## 5. Instrucciones para Claude Code
Al generar código para este proyecto, debes:
1.  **Evitar lo Genérico:** No uses colores azules de Tailwind por defecto ni botones redondeados estándar. Todo debe ser minimalista y rectangular o con radios muy finos.
2.  **Mantener la Sincronización:** Siempre que se modifique un pedido o una mesa, asegúrate de actualizar el `localStorage` para mantener el "Global State Bridge".
3.  **Performance:** El código debe ser ligero. Usa `memo` en componentes de alto renderizado como las mesas del mapa para evitar lag.
4.  **Tono:** El software debe hablar con autoridad y elegancia. (Ej: "Initialize Secure Layer" en lugar de "Login").

---

**Estado del Sistema:** MMXXVI Edition - Santiago de Chile.