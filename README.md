# VozAmiga · Web y aplicaciones

Proyecto para el trabajo final de **Control de Gestión** (Universidad de Zaragoza).
Contiene una web pública para captar clientes y **tres aplicaciones separadas**, una por perfil.

| Pieza | Ruta | Para quién | Acceso |
|---|---|---|---|
| Web pública (6 páginas) | `index.html` | Familias, ayuntamientos y buscadores | Libre |
| App de Carmen | `app/carmen/` | La persona mayor (de usted, solo voz) | Libre (demo) |
| App de la familia | `app/familia/` | Laura y hasta 3 familiares (de tú) | PIN **2026** |
| App de Dirección / CMI | `app/direccion/` | Solo el equipo directivo (cada puesto con sus pestañas) | Código **VOZ-CG-2026** |

> Los códigos de acceso son de demostración. La validación ocurre en el navegador, así que **no es seguridad real**. Para un producto real haría falta un servidor con autenticación.

## Cómo abrirlo

**Está publicado en internet.** Basta con abrir el enlace, también desde el móvil:

- Web pública (desde ella se entra a Carmen y a la app de la familia): <https://unaiayora.github.io/vozamiga/>
- Cuadro de mando de Dirección: <https://unaiayora.github.io/vozamiga/app/direccion/>

Usa **Chrome, Edge o Safari**. Para que Carmen te oiga, el navegador pedirá permiso para usar el micrófono. Si no lo das, puedes hablarle con los botones o escribiendo.

**La voz de Carmen en la web publicada.** GitHub Pages solo sirve archivos, así que no puede generar voz en directo. Por eso las frases de Carmen ya están grabadas con la voz neuronal de Microsoft (Ximena), en `app/carmen/voz/`: unas 440 frases (saludos, juegos, cuentos, recetas, medicación, avisos…). Las respuestas que cambian cada vez, como la hora exacta, el tiempo del día o un mensaje escrito por la familia, las dice la voz del dispositivo. En el móvil, esa voz suele ser bastante natural.

**En local, con la voz neuronal en directo para todas las frases:**

```powershell
pip install edge-tts
```

```powershell
python servidor.py
```

Se abre <http://localhost:5510>.

**Para volver a grabar las frases** (por ejemplo, si cambias textos de Carmen): arranca `servidor.py`, recoge las frases que dice Carmen y genéralas con edge-tts en `app/carmen/voz/`. El índice está en `voz/indice.json`.

**Para actualizar la web publicada**, sube los cambios al repositorio con `git push`. GitHub Pages la actualiza en uno o dos minutos.

## Qué hay en cada parte

### Web pública

La portada (`index.html`) sigue la estructura de seasgeosciences.com, adaptada al contenido de VozAmiga:

1. **Precarga** con un dial «[ 00 ] Sintonizando voces». Después, todas las páginas se encadenan con una **transición de cortina**.
2. **Hero a pantalla completa:** 4 fotos que se suceden con efecto Ken Burns, una onda de voz en canvas, titular con líneas que suben y un pie de foto cambiante. Incluye reloj y coordenadas de Zaragoza.
3. **Quiénes somos:** un manifiesto que se revela palabra a palabra, una imagen que se abre con máscara y cifras animadas.
4. **Valores:** filas grandes con una imagen flotante que sigue al cursor.
5. **Servicios:** se fijan en pantalla y avanzan en horizontal con el scroll (7 tarjetas y una barra de progreso).
6. **Cómo funciona:** la esfera de voz 3D.
7. **Cintas de texto infinito:** su velocidad depende de la del scroll.
8. **Alcance:** mapa de España dibujado con puntos y 10 ciudades piloto. Al pasar el ratón por una ciudad, unos arcos la unen con Zaragoza y aparece una ficha.
9. **Resto de la portada:** privacidad, planes, testimonios, preguntas frecuentes y «Hablemos».
10. **Botón «Activar sonido»:** la web saluda por voz y suena un fondo ambiental suave.

- Cursor personalizado y scroll suave con Lenis.
- Se respeta `prefers-reduced-motion`.
- Diseño adaptado a móvil.
- Las otras 5 páginas (Cómo funciona, Planes, Ayuntamientos, Privacidad y Contacto) se mantienen.
- Los formularios **no envían datos a ningún sitio**.

### App de Carmen (`app/carmen/`)

**Voz humana** (motor en `app/carmen/voz.js`)
- Carmen usa automáticamente la voz más natural que haya disponible, en este orden:
  1. **Voz neuronal de Microsoft**, generada por `servidor.py`. Por defecto es la voz Ximena, en español de España, y se puede cambiar a Elvira o Álvaro.
  2. **Voz premium con clave propia:**
     - ElevenLabs: hiperrealista.
     - OpenAI `gpt-4o-mini-tts`: se le indica el tono, por ejemplo «cálida, pausada, como una persona real».

     La clave se escribe en el panel Demo y se guarda solo en ese navegador.
  3. **Voz del navegador.** Si es neuronal («Natural» en Edge), Carmen le envía frases enteras y sin forzar el tono, para que entone como una persona.
- Las emociones (alegre, tranquila, empática o urgente) cambian el ritmo y el tono de forma sutil, porque exagerarlo suena a robot.
- Habla con muletillas variadas que no se repiten seguidas («Mire», «Pues mire», «¡Anda!», «Vaya…»).
- Adapta el texto antes de leerlo para pronunciarlo bien: «11°» se lee «11 grados», «%» se lee «por ciento» y «€» se lee «euros».
- Mientras se genera la voz, el círculo «piensa». Cuando habla, se mueve con el **volumen real del audio**.
- Los subtítulos se sincronizan con el tiempo exacto de cada palabra.
- Si una voz falla o no hay conexión, pasa sola a la siguiente, sin cortar la conversación.

**Subtítulos e imagen**
- Subtítulos tipo karaoke que se iluminan palabra a palabra.
- Visualizador circular que reacciona a la voz de Carmen y al micrófono.
- Modo **«Conversación continua»**: vuelve a escuchar sola después de responder.

**Qué entiende**
- Hora y fecha.
- Tiempo real de Zaragoza (Open-Meteo).
- Agenda y citas.
- Medicación.
- **Mensajes de la familia:** se los lee y ella puede responder por voz.
- **Llamar a Laura:** suena en la app de la familia.
- **«¿Dónde he dejado las gafas?»:** ella dice dónde las deja y VozAmiga se lo recuerda después.
- Recuerdos de la familia y cumpleaños.
- **Juegos:** refranes, adivinanzas y memoria.
- **Ocio:** chistes, cuentos, curiosidades, música (una jota) y recetas paso a paso («siguiente»).
- **Bienestar:** respiración guiada, gimnasia suave, síntomas, ánimo bajo y rutina de buenas noches.
- «Borra todo» y **«¡ayuda!»**, que muestra los pasos del aviso en directo.

**Otras funciones**
- **Respaldo sin micrófono:** 6 botones rápidos, el botón «Más» con 20 frases y una caja de texto.
- **Privacidad:** solo se guardan **indicadores**, nunca el texto de las conversaciones.

### App de la familia (`app/familia/`)

Diseño de móvil con efecto cristal y **modo oscuro**. Se entra como Laura, Pablo o Marta con el PIN **2026**. Tiene 5 pestañas:

- **Inicio:**
  - Anillos de bienestar del día (charla, medicación y actividades).
  - Llamadas entrantes de Carmen a **pantalla completa**: «Aceptar» o «En 10 min».
  - Acciones rápidas y actividad en directo.
- **Bienestar:**
  - Ánimo de esta semana frente a la anterior.
  - Minutos de charla.
  - **Mapa de calor 24 h × 7 días.**
  - Actividades del mes.
  - **Informe mensual en PDF.**
- **Hablar:**
  - Chat con Carmen: VozAmiga le lee los mensajes en voz alta y aparece «leído».
  - Respuestas rápidas.
  - **Temas para la charla**, que la IA saca en la conversación.
  - Historial de llamadas.
- **Alertas:** llegan en directo y muestran su estado (detectada → revisada → resuelta).
- **Cuidados:**
  - Agenda de Carmen.
  - Medicación y citas (se reflejan en su app).
  - Cumpleaños.
  - Familiares avisados.
  - Plan contratado.
  - Borrado de datos.

### App de Dirección / CMI (`app/direccion/`)

- **Acceso:**
  - La pantalla de entrada **muestra el código de equipo: `VOZ-CG-2026`**. El botón «Usar código» lo rellena solo.
  - Después se elige el rol: CEO, Control de Gestión, CFO, COO, CTO, CMO, Comercial o CSO.
- **01 Resumen:**
  - Semáforos y KPIs.
  - Alertas de desviación con **plan de mejora**.
  - Usuarios frente a la senda hacia el punto muerto.
- **02 Estrategia:** misión, visión, valores, DAFO, CAME, líneas estratégicas y organigrama.
- **03 Mapa estratégico:** 17 objetivos con relaciones causa-efecto.
- **04 CMI:** tabla filtrable y exportable a CSV.
- **05 Fichas:** una por objetivo, con el modo «¿Y si…?».
- **06 Simulador financiero:** escenarios, punto muerto y tesorería a 36 meses.
- **07 Operaciones en vivo:** cola de alertas con cronómetro.
- **08 Presupuestos · presupuesto maestro editable (36 meses):**
  - **Partidas** por centro de responsabilidad: Comercial, Marketing, Operaciones, Tecnología, Estructura y Finanzas.
    - Cada partida tiene tipo (ingreso, gasto, gasto financiero, inversión o financiación), método de cálculo, importes de los años 1, 2 y 3, meses de inicio y fin, plazo de cobro o pago, vida útil, responsable y nota.
    - Métodos de cálculo: importe fijo al mes, importe anual, € por usuario, € por alta, % sobre ventas o importe único.
    - Se editan en la propia tabla o con el botón **«＋ Nueva partida»**, que abre un formulario con vista previa mes a mes y el efecto en el EBITDA y en la caja.
  - **Cuenta de resultados analítica:** ventas → margen de contribución → costes fijos por área → EBITDA → amortizaciones → EBIT → gastos financieros → impuesto (con compensación de pérdidas) → resultado neto.
    - Vista anual con «% sobre ventas», trimestral o mensual.
    - Gráfico de cascada.
    - Comparación con el plan del CFO.
  - **Tesorería:** cobros y pagos según el plazo de cada partida. Avisa de la necesidad de financiación y recomienda la póliza.
  - **Objetivos presupuestarios:**
    - Se pueden añadir objetivos, por ejemplo «Marketing ≤ 12 % de las ventas en el año 2», con una métrica, un periodo, una meta y un responsable.
    - Cada uno se evalúa al instante con semáforo y diferencia frente a la meta. Hay sugerencias con un clic.
  - **Circuito de aprobación:** Borrador → En revisión → Validado por Control de Gestión → Aprobado por el CFO o el CEO. Si se edita algo después, vuelve a borrador con una versión nueva.
  - **Versiones** guardadas, comparación entre ellas, restauración e **historial** de quién cambió qué.
  - Exportación a Excel (CSV) mes a mes.
  - Con los valores iniciales, el EBITDA coincide con el resultado del plan del CFO: −198 k€, 21 k€ y 345 k€.
- **09 Clientes y captación (nuevo):**
  - Economía unitaria con controles deslizantes: margen, vida media, **LTV**, **LTV/CAC** y meses para recuperar el CAC, con indicadores de aguja.
  - Embudo de captación y canales con su CAC.
  - **Radar de equilibrio del CMI** por perspectivas.
  - **Retención por cohortes.**
- **Máquina del tiempo (nueva):**
  - Un control deslizante en la barra superior lleva el CMI a cualquier mes anterior (3–14). El botón ▶ reproduce la evolución mes a mes.
  - Los semáforos, KPIs y alertas se recalculan con la meta progresiva («senda») de ese mes.
- **Informe del comité (nuevo):**
  - Genera un informe imprimible o en PDF con el CMI, las desviaciones y sus planes de mejora, las finanzas y los acuerdos.

### Pestañas propias de cada puesto

Todo el equipo ve las 9 pestañas comunes. **Cada puesto suma 2 pestañas de su trabajo.** Control de Gestión, CFO y CEO tienen **acceso total**: ven todas las áreas, editan todas las partidas y aprueban el presupuesto. El resto solo edita las partidas de su centro de responsabilidad y no puede abrir las pestañas de otros puestos.

| Puesto | Pestaña 1 | Pestaña 2 |
|---|---|---|
| Control de Gestión | **Desviaciones presupuestarias:** real frente a presupuesto por partida, tolerancia, desviación de ventas por volumen y por precio, y petición de explicaciones al responsable | **Contabilidad analítica:** coste completo por centro, reparto de costes indirectos con 3 criterios y rentabilidad por plan |
| CFO | **Balance y ratios:** balance previsional que cuadra al euro, fondo de maniobra, ROA, ROE, liquidez, endeudamiento y cobertura | **Financiación:** simulador de préstamo con sistema francés y carencia, cuadro de amortización, póliza recomendada y fuentes de financiación |
| CEO | **Iniciativas estratégicas:** diagrama de Gantt con el avance editable, iniciativas retrasadas y presupuesto | **Mapa de riesgos:** matriz de probabilidad × impacto, plan de mitigación y alta de riesgos |
| COO | **Calidad del servicio:** gráfico de control con límites ±3σ, distribución de tiempos y SLA de 15 minutos | **Capacidad y turnos:** carga 24 h × 7 días, plantilla necesaria por turno y su coste frente al presupuesto |
| CTO | **Plataforma e IA:** disponibilidad, latencia y coste de IA frente al presupuesto. Umbral del detector de riesgo con matriz de confusión: sensibilidad frente a falsas alarmas | **Hoja de ruta:** tablero kanban vinculado a los objetivos del mapa estratégico |
| CMO | **Campañas y ROI:** CAC y ROI por canal, y reparto del presupuesto con un optimizador de rendimientos decrecientes | **Marca y NPS:** evolución del NPS (promotores y detractores), temas de las encuestas y cuota de conversación |
| Dirección Comercial | **Pipeline institucional:** tablero kanban de ayuntamientos con pipeline ponderado y convenios frente a la meta | **Previsión y comisiones:** altas reales y previstas, cumplimiento de cuota y plan de comisiones con acelerador |
| CSO | **Sensibilidad:** diagrama de tornado y matriz usuarios × precio del resultado del año 3 | **Competencia:** mapa de posicionamiento, cinco fuerzas de Porter y tabla comparativa |

Todas las cifras salen de un único fichero, `app/shared/data.js`. Los valores «reales» del CMI son **simulados** y así aparecen indicados en la app.

## Guion de demo para la exposición (≈ 2 min)

1. **Preparación:** arranca `python servidor.py` y abre tres pestañas con Edge o Chrome:
   - Carmen.
   - Familia (PIN **2026**).
   - Dirección (código **VOZ-CG-2026**), en «Operaciones en vivo».
2. **Portada:** enseña la precarga, el hero, los servicios en horizontal y el mapa de pilotos.
3. **Carmen:** activa «Conversación continua» y prueba:
   - «¿Qué tiempo hace?»
   - «Cuéntame un chiste»
   - «Vamos a jugar a los refranes»
4. **Familia → Carmen:** en «Hablar», envía «Te llamo esta tarde». Carmen avisa y lee el mensaje.
5. **Carmen → Familia:** di «llama a Laura». En Familia suena la llamada a pantalla completa. Al pulsar «Aceptar», Carmen muestra «en llamada».
6. **Carmen:** di **«¡Ayuda!»**. Pasa lo siguiente:
   - En Familia salta la alerta roja.
   - En Dirección entra en la cola con el cronómetro en marcha.
   - Al pulsar «Revisar y avisar a familia», se actualiza el KPI P2.
7. **Dirección:**
   - Arrastra la **máquina del tiempo** al mes 6 y pulsa ▶ para ver cómo mejoran los semáforos.
   - En **08 Presupuestos**, sube «Marketing digital» del año 2 de 4.000 a 9.000 €/mes. El EBITDA cae y el objetivo «Marketing ≤ 12 %» se pone en rojo.
   - Envía el presupuesto a revisión. Entra como Control de Gestión para validarlo y como CFO para aprobarlo.
8. **Roles:** cierra sesión y entra como COO. Solo ve sus 2 pestañas y solo edita las partidas de Operaciones.
9. **Cierre:** «Informe del comité».

Para empezar de cero: botón «Demo» → «Reiniciar datos de la demo» en la app de Carmen.

## Hallazgos del modelo que conviene revisar en el trabajo

Al programar el modelo con vuestras cifras salen cuatro cosas que un profesor podría preguntar:

1. **Mapa estratégico:** el enunciado pide entre **16 y 22 objetivos** y la diapositiva 23 tiene 11. La app propone 6 más, marcados como «PROPUESTA»: F3, C4, C5, P4, P5 y A4. El total es 17.
2. **Tesorería:** con 450.000 € de financiación, la caja queda en **negativo entre el mes 13 y el 22**, con un mínimo de unos −35.000 € en el mes 17. Pasa porque en el año 2 suben los costes fijos antes de llegar al punto muerto. Soluciones: una póliza de crédito de unos 40.000 €, más colchón o escalonar las contrataciones.
3. **Meta del CMI:** «2.600 usuarios en el mes 18» se calculó con los fijos del año 1 (27.000 €/mes). En el año 2 los fijos son de unos 35.000 €/mes, así que el punto muerto real del mes 18 son **~3.334 usuarios**. El plan del CFO llega a 3.500 y por eso cuadra, pero la meta del CMI está mal referenciada.
4. **Escenario pesimista:** con 6.000 usuarios en el año 3 y los mismos costes fijos, el año 3 cierra con unos −1.000 € y el punto muerto llega en el mes 24. La diapositiva 22 dice que «seguiríamos por encima del punto muerto».

Las cifras del escenario esperado coinciden exactamente con las de la diapositiva 22: ingresos y costes de 168/366, 588/567 y 1.260/915 k€, y punto muerto en el mes 18.

## Créditos

- Fotos: [Unsplash](https://unsplash.com), licencia libre, enlazadas directamente.
- Librerías por CDN: GSAP y ScrollTrigger, Lenis y Chart.js.
- Fuentes: Fredoka, Nunito Sans y JetBrains Mono (Google Fonts).
- Los testimonios y los datos de uso son ilustrativos.
