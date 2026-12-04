# JR Training Performance · Nutrición

Aplicación web local para registrar clientes, estimar necesidades energéticas, crear propuestas de cinco comidas con tres alternativas, editar alimentos/gramajes y exportar dietas a Word compatible o PDF mediante impresión del navegador.

## Cómo abrirla

1. Descomprime `jr-performance-nutricion.zip` en una carpeta del ordenador.
2. Abre `index.html` con Chrome, Edge o Firefox actualizado.
3. No necesita instalación, servidor, cuenta ni clave API.
4. Los datos se guardan en el almacenamiento local (`localStorage`) del navegador y del dispositivo utilizado.

> Recomendación: utiliza siempre el mismo navegador y equipo. Pulsa **Exportar datos** para descargar una copia JSON periódica. Borrar los datos del navegador puede eliminar clientes, dietas y alimentos guardados.

## Funciones incluidas

- Alta, edición y eliminación de fichas de clientes.
- Campos: sexo para la ecuación, edad, peso, altura, actividad, objetivo, entrenamiento, preferencias y restricciones alimentarias.
- **Alimentos excluidos por cliente** (alergias, intolerancias o rechazos), marcados sobre la base de alimentos. El generador no los utiliza y el editor los señala si se añaden a mano.
- Seguimiento del peso con historial.
- Estimación energética con Mifflin-St Jeor, factor de actividad y ajuste porcentual configurable.
- Propuesta inicial de proteína, grasa e hidratos. La **grasa se puede fijar en g/kg o en % de las kcal**, por ejemplo cuando la pauta un médico o endocrino; los hidratos se calculan con lo que queda.
- **Día de entrenamiento + día de descanso** (opcional), cada uno con su propio ajuste calórico. El pre y el post-entreno solo aparecen en el día de entreno.
- **Estructura de comidas configurable**: de 1 a 8 comidas con nombre, tipo, % de las kcal y hora. Plantillas rápidas de 3, 4, 5 y 6 comidas. Tres alternativas por comida.
- **Ayuno intermitente** (12:12, 14:10, 16:8, 18:6, 20:4 o ventana personalizada), con reparto automático de horas y aviso de comidas fuera de la ventana.
- **Comidas libres** («comida trampa»): cuándo, veces por semana, a qué comida sustituye e impacto calórico semanal estimado.
- **Recetas propias** (ingredientes, peso final cocinado y raciones; valores por 100 g calculados) y **alimentos de marca** con los valores de su etiqueta.
- **Biblioteca de 67 recetas fitness** (incluye recetas ⚡ rápidas y 🥡 para tupper) (apartado «Recetas»): desayunos, comidas y cenas, snacks, post-entreno y postres, con filtros por momento del día y por vegetariana/vegana, y buscador por receta o ingrediente. Cada receta es una ración con los ingredientes de la base pesados en crudo; las kcal y macros las calcula la app (no están escritas a mano). Se pueden editar o duplicar para adaptarlas.
- **Usar receta en una comida del plan**: en el editor, «🍳 Usar receta en esta alternativa» sustituye la alternativa por la receta y ajusta la cantidad a las kcal de esa comida. El PDF, el Word y la página del cliente incluyen la receta con los **ingredientes escalados** a esa cantidad y los pasos. Si una receta lleva un alimento excluido en la ficha, se avisa.
- **Deporte y volumen de entrenamiento** en la ficha. El desplegable agrupa fuerza y físico, contacto, resistencia, equipo y salud. El planificador compara la proteína, los hidratos (g/kg) y la grasa (% kcal) del plan con los rangos de referencia del deporte, da consejos con su fuente y puede aplicar valores iniciales, siempre editables.
- **Corte de peso** para deportes con categoría (combate, powerlifting):
  - categoría, pesaje la víspera o el mismo día y hora del combate;
  - semáforo con los márgenes de la guía ISSN 2025 (6,7 % a 72 h, 5,7 % a 48 h y 4,4 % a 24 h) y pesos máximos orientativos para cada momento;
  - ritmo semanal necesario, horas de recuperación y aviso con recuperación corta;
  - pesajes con hora, color de orina y sensaciones (también desde el móvil del peleador);
  - gráfica con la línea de la categoría, estrategias, rehidratación tras el pesaje y señales de alarma.
- **Suplementación** en el plan: proteína, creatina, cafeína, hidratos para el entreno (maltodextrina, ciclodextrina, amilopectina…), electrolitos, beta-alanina, bicarbonato y suplementos personalizados. Calcula la dosis de referencia con el peso, la cafeína avisa por encima de 200 mg por toma o de 400 mg al día, y la proteína en polvo suma sus macros a los totales «con suplementos». Sale en el PDF, en el Word y en la página del cliente.
- Edición de alimentos y gramajes con recálculo de kcal y macros.
- Selección de una alternativa por comida para consultar los totales diarios.
- Base de alimentos editable, con valores por 100 g o 100 ml: **807 alimentos de BEDCA** (base oficial española), la base orientativa JR y tus alimentos propios. Filtros por fuente y buscador sin tildes que admite plurales.
- Exportación de Word compatible (`.doc`) y **documento PDF corporativo** (ventana lista para «Guardar como PDF», con opción de mostrar solo la alternativa recomendada y de ocultar kcal y macros).
- **Enlace para el cliente** sin servidor: el cliente ve su plan en el móvil, apunta peso y perímetros y te los envía por WhatsApp; tú los importas en su ficha.
- Seguimiento de peso y **perímetros** (cintura, cadera, pecho, brazo, muslo y gemelo) con origen del dato (entrenador o cliente), variación desde el primer registro y **gráfica de evolución**, que también ve el cliente en su página.
- **Guía de medición** (cómo pesarse y dónde medir cada perímetro) en la página del cliente y en el seguimiento.
- Logo oficial de JR Performance en la app, en el PDF, en la página del cliente y en el icono de la pestaña. Estética oscura **cyberpunk/Atari**.
- Planes guardados por cliente: se pueden volver a abrir, editar, exportar o eliminar desde el planificador.
- Copia de seguridad completa en JSON.
- **Dietas variadas**: cada dieta nueva usa combinaciones distintas de alimentos; en el editor, «🎲 Nuevas variantes» la regenera con los mismos objetivos.
- **Opción rápida ⚡** (planificador, paso 3): añade a cada comida una alternativa de fácil preparación (para llevar o comer en poco tiempo) con las mismas kcal aproximadas. **Alternativas con receta 🍳**: el generador puede proponer recetas de la biblioteca que encajen con cada comida.
- **Comida fuera de plan** (página del cliente, «🍔 Me he salido del plan»): el cliente apunta qué ha comido y la página propone reducir hidratos y grasas de las comidas que quedan (no la proteína ni la verdura), con un límite del 40 % por comida. El porcentaje a compensar (0 %, 50 % o 100 %) se elige en ⚙ Ajustes. Es una estimación; desactívalo (0 %) con clientes con riesgo de conducta alimentaria. Lo comido llega en el registro que te envía.
- **Revisión semanal**: en ⚙ Ajustes eliges día (lunes o domingo, u otro) y hora. El cliente ve un aviso cuando toca, puede añadir una **alarma semanal a su calendario** (archivo .ics) y rellena un **check-in** (energía, hambre, sueño y cumplimiento). En el Panel aparecen los clientes con la revisión pendiente.
- **Fotos de progreso 📷** (seguimiento del cliente y página del cliente): por fecha y tipo (frente, perfil, espalda), con comparador antes/después y botón para compartir. Se guardan solo en ese dispositivo (IndexedDB) y **no van en la copia de seguridad**.
- **Sugerencia de kcal por tendencia**, **plantillas de plan** y **resumen de la semana** (ver historial 1.8.0).
- **Lista de la compra 🛒** semanal a partir del plan (en el editor y en la página del cliente), agrupada por tipo de alimento.

## Usar la app en otro ordenador, portátil o tablet

**Tus datos viven en el navegador de cada dispositivo** y no se sincronizan solos. Para llevarlos a otro equipo: **⚙ Ajustes → Exportar copia (.json)** en el dispositivo de origen, y en el nuevo **⚙ Ajustes → Importar copia…**:
- **Reemplazar todo**: deja el dispositivo igual que la copia (antes descarga automáticamente una copia de lo que había).
- **Añadir solo lo que falta**: conserva lo de ese dispositivo y suma los clientes, planes y alimentos que no tenga.

Elige un dispositivo principal y pasa la copia cuando cambies de equipo. Si trabajas en dos a la vez, cada uno tendrá datos distintos.

**Portátil u ordenador con Windows:** copia la carpeta de la app (USB, Drive…), crea el icono con `Crear icono en el escritorio.bat` e importa tu copia.

**Tablet o móvil (o cualquier equipo, desde internet):** publica la app en Netlify, **en un proyecto aparte** del de la página del cliente, arrastrando la carpeta `publicar-app`. Después:
- **iPad/iPhone (Safari):** abre la dirección → botón Compartir → **Añadir a pantalla de inicio**.
- **Android (Chrome):** menú ⋮ → **Instalar aplicación** o **Añadir a pantalla de inicio**.
- **Ordenador (Chrome/Edge):** icono de instalar en la barra de direcciones.

Queda como una app con tu logo, en pantalla completa, y **funciona sin conexión** una vez abierta (útil en el gimnasio). Con internet carga siempre la última versión.

Ten en cuenta:
- La versión de internet y la del archivo del ordenador guardan los datos por separado, aunque estén en el mismo navegador. Usa Exportar/Importar para pasarlos.
- Se recomienda dejar ese proyecto de Netlify **privado** (Netlify te pedirá iniciar sesión la primera vez en cada dispositivo). La app no contiene datos de clientes, pero así nadie más la usa.
- En iPad, Safari puede borrar los datos de webs que no se usan en semanas: úsala instalada en la pantalla de inicio y exporta copia a menudo.

## Icono en el escritorio (Windows)

Para abrir la app como un programa, con tu logo y en su propia ventana sin barra de direcciones:

1. Los archivos `Crear icono en el escritorio.bat`, `crear-acceso-directo.ps1` y `jr-logo.ico` deben estar **en la misma carpeta que `index.html`**.
2. Haz doble clic en **Crear icono en el escritorio.bat**. Si Windows avisa («Windows protegió su PC»), pulsa **Más información → Ejecutar de todas formas**.
3. Aparece el icono **JR Nutricion** en el escritorio. Se abre con Chrome en modo ventana; tus datos son los mismos que en Chrome.

Si mueves la carpeta de la app, vuelve a ejecutar el instalador.

**Método manual (si el instalador no funciona):**
1. Clic derecho en `index.html` → **Mostrar más opciones** → **Enviar a** → **Escritorio (crear acceso directo)**.
2. En el escritorio, clic derecho sobre el acceso directo → **Propiedades** → pestaña **Acceso directo** → **Cambiar icono…** → **Examinar** → elige `jr-logo.ico` de la carpeta de la app → **Aceptar**.
3. Opcional, para que se abra en ventana propia: en ese mismo cuadro, en **Destino**, escribe la ruta de Chrome seguida de `--app=` y la ruta del `index.html`. Por ejemplo:
   `"C:\Program Files\Google\Chrome\Application\chrome.exe" --app="file:///C:/Users/TU-USUARIO/JR/index.html"`

## Enlace para el cliente: cómo funciona y cómo publicarlo

**Funcionamiento.**
1. En el editor de una dieta, pulsa **🔗 Enlace para el cliente**. La dieta se comprime y va dentro del propio enlace, en la parte que sigue a `#`. Los navegadores nunca envían esa parte al servidor que aloja la página.
2. El cliente abre el enlace en el móvil y ve su plan. En **Mi registro** apunta peso y perímetros, que se guardan solo en su navegador.
3. Al pulsar **Enviar por WhatsApp** (o Copiar o Compartir), el cliente te manda un mensaje con un código que empieza por `JRREG.`.
4. En la app, pulsa **Importar registro** y pega el mensaje. Verás una vista previa: qué registros son nuevos, cuáles ya estaban y cuáles se descartan por valores fuera de rango. Después se importan a su ficha marcados como «Cliente». Si te envía otra vez todos sus registros, los repetidos no se duplican.

Cada ficha tiene un código interno: solo se aceptan registros generados desde un enlace de esa ficha. El enlace es una copia: si cambias la dieta, genera y envía uno nuevo.

**Publicación (una sola vez, y de nuevo cuando cambie la página del cliente).** El cliente necesita abrir la página desde internet, no desde tu ordenador. Publica en un alojamiento estático gratuito estos diez archivos y la carpeta `iconos`: `cliente.html`, `cliente.css`, `cliente.js`, `codec.js`, `progreso.js`, `guias.js`, `logo.js`, `base-jr.js`, `foods-bedca.js` y `fotos.js`. Para actualizarla en Netlify: **Deploys → arrastra la carpeta nueva**. La dirección no cambia y los enlaces antiguos siguen abriéndose.
- **Netlify Drop**: entra en app.netlify.com/drop, arrastra una carpeta con esos archivos y copia la dirección que te da.
- **GitHub Pages**: crea un repositorio, sube los archivos y activa *Settings → Pages*. La dirección será del tipo `https://usuario.github.io/repositorio/cliente.html`.

Después, en la app, abre **⚙ Ajustes** y pega la dirección completa de `cliente.html`. Ahí también puedes poner tu WhatsApp (con prefijo, sin +), elegir qué perímetros pedir y decidir si el cliente ve las kcal y macros. Con **Vista previa** puedes probar la página del cliente en local antes de publicarla.

**Privacidad y RGPD.** El alojamiento solo sirve archivos: no recibe ni guarda dietas ni registros. Aun así, el enlace contiene el plan y el nombre de pila del cliente, así que envíalo solo a esa persona. El peso y los perímetros son datos personales de salud: informa al cliente de para qué los usas, recoge su consentimiento y revisa tus obligaciones de protección de datos. La página del cliente no carga recursos externos, y una política de seguridad (CSP) le impide conectarse a ningún sitio.

## Base de alimentos BEDCA

`foods-bedca.js` contiene los alimentos de **BEDCA**, la Base de Datos Española de Composición de Alimentos (www.bedca.net), descargados el 9/11/2026 desde su servicio público de consulta:
- Valores por **100 g de porción comestible**. La energía se ha convertido de kJ a kcal (÷ 4,184).
- Se han incluido **807 de 969** alimentos. Los 162 restantes no tienen informado algún valor básico (energía, proteína, grasa o hidratos) y no se han rellenado con ceros ni con estimaciones.
- **26 alimentos llevan el aviso «Revisar»**, porque se detectaron incoherencias en la propia fuente. Por ejemplo, «Arroz, hervido» o «Lenteja, hervida» figuran con valores propios del alimento en crudo, y en las bebidas alcohólicas la energía no cuadra con los macros porque el alcohol no se cuenta. El generador nunca los usa como sustitutos.
- La categoría (proteína, hidratos…) es una clasificación orientativa propia, a partir del grupo BEDCA y del reparto energético.
- Los líquidos de BEDCA están en gramos, no en mililitros: 100 g de leche no son exactamente 100 ml.
- Si editas un alimento BEDCA, queda marcado como «BEDCA · editado». Los alimentos BEDCA no se pueden eliminar, igual que la base JR.
- Cita la fuente si reutilizas los datos y consulta las condiciones de uso publicadas en www.bedca.net.

## Abrir el proyecto en Claude Code

Abre esta carpeta como proyecto en Claude Code. El archivo `CLAUDE.md` contiene el contexto y las instrucciones de desarrollo. Puedes pedirle, por ejemplo:

- "Añade una opción para introducir alimentos personalizados dentro de cada cliente."
- "Haz que pueda configurar el número de comidas y sus porcentajes energéticos."
- "Añade una plantilla de dieta distinta para días de entrenamiento y descanso."
- "Mejora la exportación e incorpora el logotipo que adjuntaré."

## Limitaciones importantes

- No utiliza IA para decidir clínicamente ni para validar la adecuación del plan; el generador crea una propuesta matemática inicial basada en combinaciones de alimentos.
- Las cantidades y equivalencias que propone el generador son aproximadas. El entrenador debe verificar las alternativas, los gramajes, los pesos en crudo/cocinado, las marcas, las alergias, las intolerancias y la idoneidad del plan.
- La ecuación Mifflin-St Jeor y el factor de actividad producen estimaciones, no mediciones del gasto energético real.
- La base de alimentos es orientativa. Contrasta los valores con etiquetas y bases de datos fiables; actualiza el alimento si utilizas una marca concreta.
- El enlace del cliente no es una sincronización en tiempo real: los registros llegan cuando el cliente envía el mensaje y tú lo importas. Si el cliente borra los datos de su navegador o cambia de móvil, pierde su historial local; lo que ya te envió sigue en su ficha.
- **Recetas:** el peso de una ración es la suma de los ingredientes en crudo (o el peso final cocinado, si lo indicas). Por eso, en el plan, la cantidad de una receta se traduce a ingredientes en crudo en el anexo: hay que pesar los ingredientes, no el plato terminado. Las especias, el agua y la sal no se cuentan. Las etiquetas vegetariana/vegana son orientativas.
- **Corte de peso:** es una herramienta de planificación y seguimiento, no un protocolo médico. No calcula protocolos de deshidratación (sauna, cargas de agua…): muestra los márgenes de la guía y avisa cuando el plan se sale de ellos. La pérdida de agua debe hacerse con supervisión. Ante señales de alarma (mareo, confusión, calambres intensos, palpitaciones, no orinar…), hay que parar y buscar atención médica. Los efectos a largo plazo de los cortes frecuentes no se conocen bien (ISSN 2025).
- **Rangos por deporte y dosis de suplementos:** son referencias orientativas de guías publicadas (ver `guias.js`, donde cada cifra lleva su fuente) y la app nunca las aplica sin que el profesional lo pida. La velocidad de bajada semanal (0,5-1 %) procede de la guía de culturismo (Helms 2014) y en combate se usa solo como orientación. No se incluyen dosis de nitrato porque no se pudieron verificar en la fuente.
- Los suplementos pueden estar contaminados con sustancias prohibidas: en deportistas con controles, usa productos con certificación de terceros (COI 2018).
- El ayuno intermitente, la grasa alta y las comidas libres son decisiones profesionales: la app solo las organiza y calcula estimaciones. El ayuno no es adecuado para todo el mundo (embarazo o lactancia, antecedentes de TCA, diabetes con medicación hipoglucemiante, menores, bajo peso…). Si hay una condición clínica, se necesita supervisión sanitaria. No guardes diagnósticos ni el motivo médico en la app.
- Los valores de las recetas son estimaciones a partir de sus ingredientes; el peso final cocinado mejora el cálculo. El impacto de las comidas libres es aproximado.
- Las desviaciones del generador respecto al objetivo dependen de la estructura y de la grasa pautada (en las pruebas, entre +1 % y +6 % de kcal). Revisa siempre los totales.
- Fuentes de las guías: Thomas, Erdman y Burke (2016), ACSM/AND/DC; Helms, Aragon y Fitschen (2014); Ricci et al. (2025), ISSN combate; Reale, Slater y Burke (2017); Kreider et al. (2017), ISSN creatina; Trexler et al. (2015), ISSN beta-alanina; Grgic et al. (2021), ISSN bicarbonato; Guest et al. (2021), ISSN cafeína; EFSA (2015), cafeína; Maughan et al. (2018), COI suplementos.
- La página del cliente necesita un navegador actual (Chrome, Safari 16.4+ o Firefox 113+) para descomprimir el enlace.
- La aplicación no interpreta el texto libre de alergias/restricciones: solo evita los alimentos **marcados como excluidos** en la ficha. Un alimento de marca o compuesto puede contener alérgenos que no aparecen en su nombre, y los alimentos añadidos después a la base no quedan excluidos automáticamente. La revisión final debe hacerla una persona.
- Cuando una exclusión obliga a sustituir un alimento, el sustituto se elige por categoría y momento del día; no es una equivalencia validada y aparece en «Avisos del generador» para revisarlo.
- No está diseñada para prescripción clínica ni para menores, embarazo, TCA o patologías que requieran intervención sanitaria especializada.
- Los datos se guardan localmente sin cifrado ni autenticación. No introduzcas diagnósticos, historiales clínicos ni otra información especialmente sensible. Para uso multiusuario o con datos clínicos habría que añadir backend seguro, control de acceso, cifrado, copias de seguridad y revisión RGPD.

## Historial de cambios

### 1.22.0 · El cliente indica lo que no le gusta, y la app resiste datos dañados
- **🙅 Lo que no me gusta (página del cliente):** el cliente marca grupos (pescado, marisco, lácteos…) o escribe alimentos y se guardan solo en su móvil. Viajan en el mismo mensaje de registro («Medirme» → enviar), incluso sin mediciones. Los textos se validan (2-40 caracteres, solo letras y números).
- **Importar:** al importar el mensaje, el entrenador **ve lo que pide** (con cuántos alimentos de la base coincide cada cosa) y no se toca la ficha hasta pulsar «Importar». Entonces se añade a «No le gusta» de su ficha y el generador lo usa como referencia en los planes nuevos; el plan actual no cambia solo. Reimportar el mismo mensaje no duplica. Si el cliente quita algo de su lista, solo llegan las altas: lo que ya no quiere excluir se quita en la ficha.
- **Más robusto ante datos dañados o muy antiguos:** al cargar, copiar o combinar datos se descarta lo que no es un registro válido y se rellena lo mínimo (nombre, listas) para que ninguna pantalla se rompa. Antes, una ficha sin nombre en una copia dañada bloqueaba la app. Probado con JSON roto, copias a medias, importaciones malformadas, nombres con HTML y enlaces de cliente incompletos.

### 1.21.0 · «No le gusta» en la ficha del cliente
- Nuevo bloque **🙅 No le gusta** en la ficha: grupos de un toque (pescado, marisco, huevo, lácteos, frutos secos, legumbres, carne roja, cerdo, setas, picante) y alimentos escritos a mano («brócoli», «atún»…), con el número de alimentos de la base que coinciden.
- El generador evita todos los alimentos y recetas que lo llevan en el nombre o en sus ingredientes, también las variantes de BEDCA y los que se añadan después. Una palabra coincide con una palabra entera del nombre (singular/plural, sin tildes): «pan» no quita la avena. Si se añade uno a mano, el editor lo señala («no le gusta: Pescado»). El aviso antes de generar y el resumen del planificador lo muestran.
- La lista de exclusión uno a uno queda plegada («Excluir alimentos concretos uno a uno») y muestra en gris lo que ya excluyen los alérgenos o «No le gusta».
- **Arreglado:** al guardar una ficha con alérgenos, todos los alimentos con ese alérgeno se guardaban también como exclusión manual; si después se desmarcaba el alérgeno, seguían excluidos sin avisar. Ahora solo se guardan las exclusiones hechas a mano.

### 1.20.1 · Aviso de versión nueva
- Al abrir la app (y al volver a ella) se compara la versión en uso con la publicada. Si hay una más nueva aparece «✨ Hay una versión nueva · Actualizar ahora», que la carga con un toque sin tocar los datos.
- Si un aparato sigue sin actualizarse, comprueba la dirección: la oficial es https://javiramosbernal91-max.github.io/jr-nutricion-web/ (las copias antiguas de Netlify o Cloudflare ya no se actualizan y guardan sus propios datos).

### 1.20.0 · Sincronización automática, lista de la compra y uso en el móvil
- **☁️ Sincronización automática (opcional)** en ⚙ Ajustes, autorizada expresamente por el profesional: el móvil y el PC se sincronizan solos al abrir la app, al volver a ella y unos segundos después de cada cambio. Se activa una vez en cada aparato con una llave de GitHub (solo permiso «gist») y una contraseña.
  - Los datos se **cifran en el aparato** (AES-GCM 256, clave PBKDF2-SHA256 de 310 000 iteraciones) antes de subirse a un gist secreto de su cuenta: en GitHub solo hay un bloque cifrado. La llave y la contraseña se guardan solo en ese navegador (`jr-nutricion-cloud`), nunca en la copia JSON ni en la nube.
  - Combina igual que «Recibir datos → Combinar» (campo a campo, pesajes sumados, borrados respetados). Si el plan que estás editando cambia en otro aparato, el editor sigue enlazado y no se pierde lo que guardes.
  - La barra lateral muestra «☁ Sincronizado hace X min» o el aviso (sin conexión, llave caducada, contraseña distinta). Una sincronización correcta cuenta como copia de seguridad.
  - No se sincronizan las fotos (siguen solo en el aparato). La página del cliente no cambia: sigue sin conectarse a nada.
  - El envío por archivo («Enviar mis datos / Recibir datos») sigue disponible.
- **Lista de la compra arreglada:** antes solo contaba la alternativa elegida de cada comida los 7 días. Ahora reparte por turnos todas las alternativas (como las rota el cliente), se elige para cuántos días (entreno y descanso por separado), se puede limitar a la elegida, los productos se tachan al tocarlos y lo que está en peso cocinado va marcado. Igual en la página del cliente.
- **Móvil:** el menú muestra el nombre de cada sección; las tablas de clientes y alimentos se ven como tarjetas con todos los datos y botones a la vista (antes quedaban fuera de la pantalla).
- **Actualizaciones más fiables:** el modo sin conexión pide siempre la versión nueva al servidor y los archivos llevan la versión en la dirección, para que el navegador no mezcle archivos viejos y nuevos.

### 1.19.0 · Sincronización campo a campo
- **Arreglado:** al combinar datos entre aparatos se podía perder un cambio. Si en el móvil se editaba la ficha de un cliente (p. ej. las notas) y en el PC se le añadía un pesaje, al combinar ganaba la ficha entera del PC y se perdían las notas del móvil.
- Ahora cada cliente, plan, alimento y plantilla guarda cuándo cambió cada campo (`_f`), y al combinar se queda con el valor más reciente **de cada campo**. Si los dos aparatos cambian el mismo campo, gana el último cambio. Los pesajes y las comidas fuera del plan se siguen sumando.
- Compatible con copias de versiones anteriores (sin fechas por campo): se combinan por registro como antes.
- Límite: el contenido de los días de un plan cuenta como un único campo; si se editan las comidas del mismo plan en los dos aparatos a la vez, se queda la versión editada más tarde.

### 1.18.0 · Alérgenos y aviso de copia de seguridad
- **Alérgenos en la ficha del cliente:** casillas con los 14 alérgenos de declaración obligatoria en la UE (Reglamento (UE) 1169/2011, anexo II). Al marcar uno, el generador excluye todos los alimentos y recetas que lo llevan, también los que se añadan después. El aviso previo a generar los lista, el planificador muestra cuántos alimentos se excluyen y el editor señala el motivo («alérgeno: Leche y derivados») si se añade uno a mano.
- **Detección orientativa:** por el nombre del alimento (y en las recetas, solo por sus ingredientes). En cada alimento se pueden corregir a mano («revisados por ti») y la lista de alimentos los muestra. Los platos preparados y productos de marca pueden llevar alérgenos que no aparecen en el nombre: hay que revisar siempre la etiqueta y el plan final.
- **Aviso de copia:** si hay clientes y hace 7 días o más que no se hace copia (o envío de datos) en ese aparato, el panel lo recuerda con «Hacer copia ahora» o «Mañana». La fecha se guarda solo en ese navegador.
- El generador tampoco usa una receta que esté marcada como excluida en la ficha.

### 1.17.0 · Más gráficas
- **Ficha de seguimiento → «📊 Más gráficas»:** peso con media móvil de 7 días (y la línea del plan de corte si lo hay), ritmo semanal en % del peso con la franja del rango objetivo, cambio de perímetros desde el inicio (hasta 3 a la vez), energía/hambre/sueño del check-in, cumplimiento del plan, comidas fuera del plan por semana y kcal de cada plan.
- **Panel:** «Tus clientes: cambio de peso» (últimas 4 semanas, en %); al tocar un cliente se abre su seguimiento.
- **Plan:** «Reparto del día» con las kcal de proteínas, hidratos y grasas por comida y los macros elegidos frente al objetivo.
- **Página del cliente:** «Mis gráficas» (peso y tendencia, ritmo semanal, perímetros, cómo se siente, cumplimiento y comidas fuera del plan) con sus propios registros.
- Todas en SVG sin librerías (), con tooltip al pasar el ratón o tocar, leyenda y «Ver datos» en tabla. Paleta de 3 colores de la marca (cian, naranja, violeta) validada para daltonismo sobre el fondo oscuro. No salen al imprimir. Son tendencias de datos caseros, no mediciones exactas.

### 1.16.0 · Más recetas y alimentos
- 26 recetas nuevas en la biblioteca (93 en total): gachas de avena con chocolate, porridge de mango, tostadas de pavo y hummus o de tortilla y queso, bizcocho de boniato, revuelto de pavo y calabacín, hamburguesa con guacamole, poke de salmón, arroz salteado, garbanzos al curry con tofu, «ramen» casero, brochetas de pollo, emperador con pisto, sopa de garbanzos, arroz con merluza y berenjena, pasta con salmón y champiñones, rollitos de calabacín, salteado de ternera, salmón al horno con patata, tortilla de boniato, boloñesa de soja texturizada, tacos de salmón, minipizza de pita, yogur proteico con piña, caqui con avellanas y queso batido con melocotón. Ideas de platos habituales en planes deportivos; cantidades y pasos propios, sin datos de ningún cliente.
- 10 alimentos nuevos al final de la base JR (f-43 a f-52): piña natural, melocotón, tomate frito sin azúcar añadido, hummus clásico, pan de pita, tortillas de maíz, soja texturizada (seca), edamame, queso rallado light y yogur proteico natural. Cada valor lleva su fuente en `base-jr.js` (fichas del MAPA, OCU, FatSecret/Open Food Facts para productos de marca). Los de marca son orientativos: hay que comprobar la etiqueta del producto que use el cliente.
- Quien ya usaba la app recibe los alimentos nuevos al abrirla (salvo que los haya borrado a propósito). Las kcal y macros de las recetas se calculan con la base, nunca a mano.

### 1.15.0 · Publicación en GitHub Pages
- La app y la página del cliente se publican en GitHub Pages (`https://javiramosbernal91-max.github.io/jr-nutricion-web/`), desde el repositorio público `jr-nutricion-web`, que solo contiene los archivos de la web (nunca datos de clientes). Motivo: en España las operadoras bloquean direcciones de Cloudflare durante los partidos de LaLiga (y desde 2026 también Champions, tenis y golf), lo que dejaba la app y los enlaces de los clientes sin abrir.
- Si en Ajustes la página del cliente era la de Netlify o la de Cloudflare, se cambia sola una vez a la de GitHub y la app lo avisa. Hay que mandar a los clientes el enlace nuevo de su plan.
- Los datos de cada dirección son independientes: para usar la app en la dirección nueva, pásale los datos con «📤 Enviar mis datos» / «📥 Recibir datos → Combinar».

### 1.14.2
- Corregido: en algunos móviles la app se quedaba en negro «cargando» porque las tipografías de Google Fonts bloqueaban la pantalla hasta llegar. Ahora se cargan sin bloquear: la app aparece al momento con la letra del sistema y cambia a Manrope/DM Sans cuando llegan.
- Modo sin conexión: si la red tarda más de 4 s (mala cobertura), se abre la copia guardada.

### 1.14.1
- Si la app falla al abrirse, ya no se queda en blanco: muestra el error y un botón «🔄 Forzar actualización» que borra solo la caché del modo sin conexión (los datos no se tocan). Arranque más tolerante si el móvil mezcla archivos de dos versiones.

### 1.14.0 · Enlaces del cliente más cortos
- El enlace del plan ocupa un 60 % menos (de ~4.700 a ~1.900 caracteres): los alimentos de la base JR y BEDCA y las recetas de la biblioteca viajan como un código corto y la página del cliente los reconstruye (por eso ahora carga `recetas.js`). Los alimentos propios, de marca o editados viajan completos. El historial de la gráfica lleva las últimas 26 mediciones y los totales de cada opción solo van si el cliente ve las macros. Se ha comprobado que el cliente ve exactamente lo mismo (comidas, recetas con sus pasos y lista de la compra).
- Si la dirección de la página del cliente sigue siendo la antigua de Netlify, el enlace sale en el formato completo de antes, para que siga funcionando.
- El mensaje de WhatsApp explica qué hacer si el enlace no se abre y, si la ficha tiene el WhatsApp del cliente, va directo a su chat.

### 1.13.0 · Más sencilla, planes sin repetir y cortes de peso con objetivo
**Uso más sencillo (sin quitar funciones: lo menos usado pasa a desplegables)**
- Panel: tres botones grandes (Nuevo cliente, Importar revisión, Crear dieta) y una sola tarjeta de «Revisión semanal» con quién ha enviado, quién no (📣 Recordar), peso, check-in, sugerencia de kcal, planes por cambiar y progreso del corte. Fuera los contadores y la cabecera de bienvenida.
- Barra superior: Importar revisión, ⚙ y Nuevo cliente. La copia de seguridad está en ⚙ Ajustes.
- Crear dieta: los ajustes finos de calorías, proteína y grasa, la tabla de comidas y el nombre del plan van en desplegables; la opción rápida y la de receta vienen activadas. Sin la columna de guía.
- Editor: tres botones principales (🔗 Enviar al cliente, 🎲 Nuevas variantes, PDF) y el resto en «⋯ Más». La unidad (g/ml) aparece junto a la cantidad.
- Alimentos: muestra los primeros 50 y «Mostrar más» (antes cargaba ~900 de golpe).
- Ficha: deporte, entrenamiento, preferencias y notas en «Más datos». Alergias y excluidos siguen siempre visibles. Ajustes: lo técnico en «Avanzado».

**Planes que no se repiten**
- Al generar, la casilla «🔁 No repetir» (activada) evita los platos y recetas de los dos últimos planes del cliente; «🎲 Nuevas variantes» evita los del plan actual y el anterior. Las plantillas y los cambios a mano no se tocan. Seis tentempiés nuevos para que haya variedad suficiente.

**Aviso para cambiar el plan**
- En la ficha: «Cambiar el plan cada…» 1, 2, 3, 4, 6, 8 o 10 semanas. Cuando toca, el Panel lo avisa con «🔄 Nuevo plan».

**Corte de peso con peso objetivo** (Seguimiento → 🎯 Planificar corte de peso)
- Peso objetivo, estrategia, fecha de inicio y fecha límite opcional. Calcula ritmo, duración, fecha estimada, hitos semanales, si va en ritmo y dibuja el objetivo en la gráfica. La sugerencia de kcal por tendencia usa el ritmo de la estrategia y pide mantenimiento en las semanas de pausa.
- Estrategias con su fuente: progresivo 0,5-0,7 %/semana [Garthe 2011; Helms 2014], estándar 0,7-1 % [Helms 2014], rápido 1-1,4 % [Garthe 2011], pausas 3+1 [Peos 2021, ICECAP], pausas 2+2 [Byrne 2018, MATADOR], recargas 5+2 días [Campbell 2020, evidencia débil].
- Avisos: ritmo necesario por encima del rango, más del 1,4 %/semana, objetivo con IMC < 18,5 (OMS) y recordatorio de TCA. Para la semana del pesaje en deportes con categoría sigue el módulo 🥊 Corte (ISSN 2025).

### 1.11.2
- La versión de la app se ve arriba en ⚙ Ajustes (en móvil y tablet el menú lateral, donde estaba, queda oculto).

### 1.11.1
- La página del cliente pasa a Cloudflare (`https://jr-nutricion.pages.dev/cliente.html`), que se actualiza sola junto con la app. Si en Ajustes tenías la dirección de Netlify, se cambia automáticamente una sola vez y la app lo avisa. Los enlaces ya enviados siguen funcionando en Netlify; para las novedades, manda a cada cliente el enlace nuevo.

### 1.11.0 · Revisiones más fáciles
- **Importar con un toque**: el mensaje que envía el cliente lleva un enlace a tu app (⚙ Ajustes → «Dirección de tu app»; por defecto, la dirección desde la que la usas). Al tocarlo, la app se abre con su registro listo para importar. Requiere que el cliente tenga un enlace del plan generado con esta versión y que la página del cliente esté actualizada.
- **Varios clientes a la vez**: en «Importar registro» puedes pegar los mensajes de varios clientes juntos; se revisan solos al pegar y se importan con un solo botón. Botón **📋 Pegar del portapapeles**.
- **Resumen nada más importar**: peso y cambio, perímetros, check-in, comidas fuera del plan y sugerencia de kcal de cada cliente, con «📋 Enviarle mi valoración», «Seguimiento» y «Preparar ajuste».
- **📣 Recordar** en la lista de revisiones pendientes: abre WhatsApp con el recordatorio escrito. Si guardas el **WhatsApp del cliente** en su ficha (campo nuevo), va directo a su chat.
- Página del cliente: tras guardar sus medidas le lleva directamente al botón de enviar, y su gráfica muestra también el historial que tienes tú (aunque cambie de móvil).
- Corregido: al editar una ficha se perdían sus «comidas fuera del plan» y la fecha de alta.

### 1.10.1
- En móvil y tablet la pantalla ya no se amplía sola: los campos usan letra de 16 px en pantallas táctiles (Safari amplía al tocar campos más pequeños) y, al abrir una ventana, ya no se pone el cursor en el primer campo (abría el teclado y ampliaba).

### 1.10.0
- **Platos con sentido**: cada alternativa es un plato reconocible, como porridge de avena, tostadas con pavo y tomate, pollo con arroz y verduras, pescado con patata, tortilla con ensalada o un bocadillo para llevar. Ya no es una suma de alimentos sueltos. El nombre del plato aparece en el editor, el PDF, el Word y el móvil del cliente.
- **Macros cuadradas en todas las opciones**:
  - en pruebas con 1.620 comidas, la desviación media frente al objetivo de la comida es del 1-4 %;
  - en 9 de cada 10 opciones, la proteína queda a menos del 6-9 %;
  - las cantidades se ajustan después de redondear.
- **Recetas como alternativa extra**: hay 3 platos normales, más la receta y la rápida. La receta lleva un complemento (pan, fruta, skyr, aceite…) si hace falta para cuadrar las macros, y el complemento nunca repite el tipo de hidrato que ya lleva la receta.
- **Tentempiés pequeños bien ajustados**: la fruta y las cantidades mínimas se adaptan al tamaño de la comida.
- **Opciones siempre distintas**: no se repite el mismo plato ni la misma combinación de alimentos.
- **21 recetas fit nuevas (67 en total)**, a partir de ideas habituales de recetarios fit españoles (Vitónica, Directo al Paladar, Fitia): guiso de pollo con garbanzos, ensalada de lentejas con atún, muffins de huevo, gambas con calabacín, pisto con huevo, mousse de chocolate y skyr… Las kcal y macros las calcula la app con la base. Las legumbres van en conserva, porque los valores de «garbanzo hervido» y «lenteja hervida» de BEDCA están marcados para revisar.

### 1.9.0
- **Generador de dietas revisado**:
  - cantidades con mínimos y máximos realistas por alimento (adiós a «avena 1 g» o «pan 388 g»);
  - si un alimento no basta, se añade un segundo hidrato de otro tipo (pan con patata, nunca patata con boniato);
  - redondeo a 5-10 g y a unidades enteras (tortitas, huevos);
  - sin alimentos repetidos en una misma opción;
  - recetas solo si la ración encaja (0,6-1,8 raciones);
  - aviso cuando no se llega a las kcal de una comida con cantidades razonables.
- **Claras de huevo en ml** (líquidas, de brick; 1 ml ≈ 1 g, diferencia < 4 %). Los datos guardados se actualizan solos si no habías editado el alimento.
- **Medidas caseras orientativas** junto a los gramos: «6 tortitas», «≈ 6½ claras», «1 cucharada», «½ plátano mediano». Aparecen en el editor, el PDF, el Word, la página del cliente y la lista de la compra. Se cambian en Alimentos → Editar → «Medida casera». El peso real depende de la marca y el tamaño.
- **Sincronizar PC, móvil y tablet sin servidor**: ⚙ Ajustes → «📤 Enviar mis datos» y, en el otro aparato, «📥 Recibir datos» → **Combinar**. Gana la versión más reciente de cada cliente, plan, alimento o plantilla; los pesajes de los dos lados se suman y los borrados se aplican. No es automático: hay que enviar el archivo.
- **Logo en la pantalla de inicio del cliente** (iPhone y Android): la página del cliente lleva iconos. Publica también la carpeta `iconos` en su proyecto de Netlify.

### 1.8.0
- **Sugerencia de kcal según la tendencia del peso** (Seguimiento y Panel). Necesita al menos 3 pesajes en 10 días o más de las últimas 3 semanas. Calcula el ritmo semanal y lo compara con la referencia del objetivo: pérdida del 0,5-1 % del peso por semana [Helms 2014] y ganancia del 0,25-0,5 % [Iraki 2019]. Con mantenimiento, recomposición o rendimiento usa una tolerancia (±0,25 % por defecto) que es criterio tuyo. Sugiere subir o bajar un paso de kcal (5 % por defecto; las dos cifras se cambian en ⚙ Ajustes). Con «Preparar en el planificador» deja los objetivos listos, pero el plan solo cambia cuando tú pulsas «Generar dieta editable». Si el plan actual tiene menos de 2 semanas, no sugiere nada: espera datos nuevos.
- **Plantillas de plan**: «⭐ Guardar como plantilla» en el editor y «Crear desde plantilla» en el planificador. Cada alimento se escala según su macro principal para acercarse a los objetivos del nuevo cliente. Avisa si alguna macro se aleja más de un 12 % y marca los alimentos excluidos en su ficha. Las plantillas van en la copia JSON.
- **Resumen de la semana** en el Panel: registros, peso, check-in, comidas fuera del plan y sugerencia de kcal de cada cliente. El botón «📋 Resumen» prepara un texto editable para enviárselo al cliente por WhatsApp.
- Corregido: en el corte de peso, un pesaje con hora anterior a las 8:00 quedaba por detrás de otro sin hora del mismo día.

### 1.7.1
- La página del cliente ya no bloquea «Me he salido del plan» ni la lista de la compra con enlaces generados por versiones anteriores: completa los alimentos con la base JR/BEDCA y avisa si alguno no se ha podido calcular.
- Corregido el aviso «tu último registro fue hace -1 días».

### 1.7.0
- Dietas distintas cada vez y botón «🎲 Nuevas variantes».
- Alternativa ⚡ rápida por comida y alternativas con receta; 20 recetas nuevas (46 en total) marcadas como rápidas o para tupper.
- Comida fuera de plan con compensación configurable en la página del cliente.
- Revisión semanal: día y hora en Ajustes, aviso y alarma .ics para el cliente, check-in y panel de revisiones pendientes.
- Fotos de progreso en el dispositivo (`fotos.js`) con comparador.
- Lista de la compra semanal.
- La base JR pasa a `base-jr.js` para que la use también la página del cliente. La página del cliente ahora necesita 10 archivos (añadir `base-jr.js`, `foods-bedca.js` y `fotos.js`).

### 1.6.0
- **Importar copia de seguridad** (⚙ Ajustes): reemplazar todo, con copia previa automática, o añadir solo lo que falta. Valida el archivo antes de cargarlo.
- **App instalable** (`manifest.webmanifest`, iconos en `iconos/`) y **modo sin conexión** (`sw.js`, red primero y caché como respaldo) cuando se abre desde internet. El archivo local funciona igual que antes.
- **Diseño para tablet**: hasta 1024 px el menú pasa arriba y la estructura de comidas se adapta.
- Icono de escritorio para Windows (`Crear icono en el escritorio.bat`, `crear-acceso-directo.ps1`, `jr-logo.ico`).

### 1.5.0
- **Recetas fitness**: biblioteca de 26 recetas (`recetas.js`) con kcal y macros calculadas con la base, apartado «Recetas» con tarjetas, filtros y buscador, y opción de duplicar o editar.
- **«🍳 Usar receta»** en cada alternativa del editor, con la ración ajustada a las kcal de la comida y aviso de alimentos excluidos.
- Anexos de recetas con los ingredientes escalados a la cantidad del plan en el PDF, el Word y la página del cliente.
- Las recetas de la biblioteca se añaden solas a los datos existentes y, si las editas, se conserva tu versión.

### 1.4.0
- **Deporte y volumen de entrenamiento** en la ficha, con recomendaciones por deporte en el planificador: hidratos según volumen (ACSM 2016), proteína y grasa por perfil (ACSM 2016, Helms 2014, ISSN 2025) y botón para aplicar valores iniciales.
- **Corte de peso** para deportes con categoría (márgenes ISSN 2025, recuperación corta según Reale et al.), con pesajes con hora, color de orina y sensaciones, gráfica con línea de categoría y alarmas. También en la página del cliente: tarjeta de corte, pesos de referencia y señales de alarma.
- **Suplementación** con catálogo de referencia (`guias.js`), dosis calculadas por peso, avisos (cafeína según EFSA 2015, creatina y categoría de peso, alérgenos) y macros de la proteína en polvo. Sale en el PDF, en el Word y en la página del cliente.
- Las gráficas tienen en cuenta la hora (varios pesajes en un mismo día) y admiten líneas de referencia.
- Los enlaces llevan suplementos y corte (v2 ampliado). Las dietas y fichas anteriores se migran solas.

### 1.3.0
- **Logo oficial** vectorizado (`logo.js`, nítido a cualquier tamaño y en cualquier color) en la barra lateral, el PDF, la página del cliente y el favicon.
- **Estética cyberpunk/Atari**: fondo violeta-negro con rejilla tenue, neones cian, magenta, violeta, naranja y amarillo, franjas Atari y botones con brillo. Tipografías sin cambios. La impresión sigue saliendo en fondo blanco.
- **Macros**: grasa editable en g/kg o en % de las kcal, con aviso cuando supera el 40 % de las kcal.
- **Días de entreno y descanso**, **estructura de comidas configurable** (nombre, tipo, %, hora) y **horas** editables en cada comida.
- **Ayuno intermitente** y **comidas libres** en el editor del plan, en el PDF, en el Word y en la página del cliente.
- **Recetas propias** y **alimentos de marca**; las recetas aparecen anexas en el PDF, en el Word y en la página del cliente. Si una receta lleva un alimento excluido, se señala igual que un excluido directo.
- **Gráficas de progreso** (`progreso.js`, SVG sin dependencias): una medida cada vez, con su resumen y un tooltip al pasar el ratón o el dedo. Color validado contra el fondo oscuro.
- **Guía de medición** para el cliente.
- Página del cliente rediseñada con tres pestañas: Plan, Progreso y Medirme. Los enlaces v2 llevan días, horas, ayuno, comidas libres y recetas, y los enlaces v1 ya enviados se siguen viendo.
- Migración automática: las dietas anteriores pasan al modelo por días sin perder nada.
- Corregido: menú del móvil que se desbordaba durante la animación al cambiar el tamaño de la ventana; un error al redibujar el editor con un campo enfocado; un estilo bloqueado por la política de seguridad de la página del cliente.

### 1.2.0
- **Base BEDCA**: 807 alimentos oficiales con fuente, código y grupo, avisos «Revisar» y filtros por fuente. El editor de dietas usa un buscador (escribir para filtrar) en lugar de desplegables con toda la base. Las exclusiones del cliente tienen buscador y la opción «Ver solo marcados». La búsqueda ignora tildes y plurales.
- **Documento PDF** corporativo en una ventana aparte, listo para «Guardar como PDF».
- **Página del cliente** (`cliente.html`) y **enlace sin servidor** (`codec.js`), con registro de peso y perímetros que el cliente envía y tú importas con vista previa, validación y sin duplicados.
- **Seguimiento ampliado** con perímetros, origen del dato y resumen de variaciones. El peso actual de la ficha pasa a ser el del registro con la fecha más reciente.
- **Ajustes**: dirección pública de la página del cliente, nombre visible, WhatsApp, perímetros solicitados y mostrar u ocultar macros al cliente.
- **Planes guardados**: ya se pueden reabrir y eliminar las dietas de cada cliente desde el planificador. Antes solo se podía editar la recién generada.
- Migración automática de los datos de la 1.1.0: se añaden BEDCA y los ajustes, y se conservan clientes, dietas y alimentos editados.

### 1.1.0
- **Exclusiones de alimentos por cliente.** Nueva sección en la ficha con la base de alimentos agrupada por categoría. El generador nunca usa un alimento excluido: si una comida se queda sin opciones, busca un sustituto de la misma categoría y la misma toma, o deja vacío ese hueco, y lo indica en «Avisos del generador». Si se añade a mano un alimento excluido, aparece un aviso inmediato, la fila se marca en rojo, hay una alerta en la cabecera de la dieta y se pide confirmación antes de exportar a Word o PDF. Las alertas internas no salen en la impresión.
- **Generador más ajustado.** El cálculo de respaldo ignoraba la proteína que aportan los alimentos de hidratos (pan, pasta, avena…), así que las propuestas superaban el objetivo en un 9-11 % de kcal y unos +50 g de proteína al día. Ahora proteína e hidratos se ajustan a la vez y el desvío medido queda entre +0,5 % y +4 % de kcal. Sigue siendo una estimación: el resto procede de los hidratos de la fruta o verdura fija y de los frutos secos.
- **Robustez.** Si se renombraba un alimento base, el generador fallaba; ahora busca un sustituto. Los clientes guardados con versiones anteriores, sin `restrictions` ni `excludedFoods`, ya no provocan errores.
- **Accesibilidad.** Pestaña activa con `aria-current`, foco gestionado en los modales (entra en el primer campo y vuelve al botón de origen), botones con `type` y etiqueta accesible, iconos decorativos ocultos a lectores de pantalla, tablas etiquetadas, avisos `aria-live` y foco visible con teclado.
- **Interfaz.** Corregidas las casillas de verificación, que salían estiradas, incluidas las de «Uso sugerido». Favicon «JR», aviso si JavaScript está desactivado, HTML reorganizado y textos que recuerdan que los cálculos son estimaciones y que no deben guardarse datos clínicos.

## Archivos

- `index.html`: estructura de la aplicación.
- `styles.css`: diseño responsive y estilos de impresión.
- `app.js`: cálculos, datos, generación y edición de dietas, ajustes, enlaces, importación y documento PDF.
- `foods-bedca.js`: base BEDCA generada automáticamente (no editar a mano).
- `base-jr.js`: base orientativa JR de alimentos y medidas caseras orientativas (la usan ambas páginas).
- `fotos.js`: fotos de progreso guardadas solo en el dispositivo (IndexedDB), con comparador (lo usan ambas páginas).
- `codec.js`: compresión y codificación de los datos que viajan en los enlaces (lo usan ambas páginas).
- `progreso.js`: gráficas de evolución y guía de medición (lo usan ambas páginas).
- `recetas.js`: biblioteca de recetas fitness (ingredientes y pasos; los valores nutricionales se calculan con la base).
- `guias.js`: rangos por deporte, márgenes de corte de peso y catálogo de suplementos, con la fuente de cada cifra (lo usan ambas páginas).
- `logo.js` y `logo.svg`: logotipo vectorizado (el `.js` es el que usan las páginas; el `.svg`, por si lo necesitas en otro sitio).
- `manifest.webmanifest`, `sw.js`, `iconos/`: instalación como app y funcionamiento sin conexión cuando se abre desde internet.
- `Crear icono en el escritorio.bat`, `crear-acceso-directo.ps1`, `jr-logo.ico`: instalador del acceso directo de Windows con el logo.
- `cliente.html`, `cliente.css`, `cliente.js`: página del cliente. Se publica junto con `codec.js`, `progreso.js`, `guias.js`, `logo.js`, `base-jr.js`, `foods-bedca.js` y `fotos.js`.
- `CLAUDE.md`: contexto de trabajo para Claude Code.
