'use strict';
/* JR Training Performance · Guías de referencia por deporte, corte de peso y suplementación.
   Cada cifra lleva su fuente. Son valores orientativos para que el profesional decida: la app nunca
   los aplica sin que él lo pida y siempre se pueden cambiar. Revisar si se publican guías nuevas.

   Fuentes:
   [ACSM16]  Thomas DT, Erdman KA, Burke LM. Nutrition and Athletic Performance. Joint position AND/DC/ACSM. Med Sci Sports Exerc 2016;48(3):543-568.
   [HELMS14] Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation. JISSN 2014;11:20.
   [ISSN25]  Ricci A, et al. ISSN position stand: nutrition and weight cut strategies for MMA and other combat sports. JISSN 2025. doi:10.1080/15502783.2025.2467909
   [REALE17] Reale R, Slater G, Burke LM. Acute-weight-loss strategies for combat sports and applications to Olympic success. IJSPP 2017 (resumen GSSI).
   [ISSN17C] Kreider RB, et al. ISSN position stand: creatine supplementation. JISSN 2017.
   [ISSN15B] Trexler ET, et al. ISSN position stand: beta-alanine. JISSN 2015.
   [ISSN21B] Grgic J, et al. ISSN position stand: sodium bicarbonate and exercise performance. JISSN 2021.
   [ISSN21C] Guest NS, et al. ISSN position stand: caffeine and exercise performance. JISSN 2021.
   [EFSA15]  EFSA. Scientific opinion on the safety of caffeine. EFSA Journal 2015;13(5):4102.
   [IRAKI19] Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports 2019;7(7):154.
   [GARTHE11] Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. IJSNEM 2011;21(2):97-104.
   [PEOS21]  Peos JJ, Helms ER, Fournier PA, et al. Continuous versus intermittent dieting for fat loss and fat-free mass retention in resistance-trained adults: the ICECAP trial. Med Sci Sports Exerc 2021;53(8):1685-1698.
   [BYRNE18] Byrne NM, Sainsbury A, King NA, Hills AP, Wood RE. Intermittent energy restriction improves weight loss efficiency in obese men: the MATADOR study. Int J Obes 2018;42(2):129-138.
   [CAMPBELL20] Campbell BI, Aguilar D, Colenso-Semple LM, et al. Intermittent energy restriction attenuates the loss of fat free mass in resistance trained individuals. A randomized controlled trial. J Funct Morphol Kinesiol 2020;5(1):19 (y comentario de reanálisis: solo difirió la masa libre de grasa seca).
   [IOC18]   Maughan RJ, et al. IOC consensus statement: dietary supplements and the high-performance athlete. Br J Sports Med 2018;52:439-455.
*/
(function(global){
  /* ---------- Deportes (agrupados) ---------- */
  const SPORT_GROUPS = [
    {label:'🏋️ Fuerza y físico', sports:[
      ['gym','Gimnasio · fuerza general','strength'],
      ['aesthetic','Estética · recomposición','physique'],
      ['bodybuilding','Culturismo / fitness de competición','physique'],
      ['powerlifting','Powerlifting · halterofilia','strength',true]
    ]},
    {label:'🥊 Deportes de contacto', sports:[
      ['boxing','Boxeo','combat',true],
      ['kickboxing','Kickboxing · Muay Thai','combat',true],
      ['mma','MMA','combat',true],
      ['grappling','BJJ · Grappling','combat',true],
      ['judo','Judo · Lucha','combat',true]
    ]},
    {label:'🏃 Resistencia', sports:[
      ['running','Running · trail','endurance'],
      ['cycling','Ciclismo','endurance'],
      ['triathlon','Triatlón · natación','endurance']
    ]},
    {label:'⚽ Equipo e intermitentes', sports:[
      ['team','Fútbol · baloncesto · balonmano','team'],
      ['racket','Pádel · tenis','team'],
      ['hybrid','CrossFit · Hyrox · híbrido','team']
    ]},
    {label:'❤️ Salud', sports:[
      ['health','Salud general · bienestar','health'],
      ['other','Otro','health']
    ]}
  ];
  const SPORTS = {};
  SPORT_GROUPS.forEach(g=>g.sports.forEach(([id,label,profile,weightClass])=>{ SPORTS[id]={id,label,profile,weightClass:!!weightClass,group:g.label}; }));

  /* Volumen de entrenamiento → hidratos diarios [ACSM16] */
  const VOLUME = {
    light:{label:'Bajo · técnica o baja intensidad', carbs:[3,5]},
    moderate:{label:'Moderado · ~1 h/día', carbs:[5,7]},
    high:{label:'Alto · 1-3 h/día de intensidad moderada-alta', carbs:[6,10]},
    veryhigh:{label:'Muy alto · 4-5 h/día', carbs:[8,12]}
  };

  /* Perfiles. protein/fatPct = rango de referencia; start = valor inicial que propone la app (dentro del rango). */
  const PROFILES = {
    strength:{label:'Fuerza', protein:[1.2,2.0], start:{protein:1.8,fatPct:25}, fatPct:[20,35], src:'ACSM16',
      tips:['La proteína diaria total importa más que el momento exacto; repártela en 3-6 comidas.','Hidratos según el volumen de entreno: más los días de sesiones largas o intensas.']},
    physique:{label:'Físico / estética', protein:[1.2,2.0], start:{protein:2.0,fatPct:22}, fatPct:[15,30], src:'HELMS14',
      lossPerWeek:[0.5,1],
      tips:['En definición: 2,3-3,1 g de proteína por kg de masa magra, 15-30 % de las kcal en grasa y el resto en hidratos [Helms 2014].','Pérdida de peso de ~0,5-1 % del peso por semana para conservar músculo [Helms 2014].','Una toma de 0,4-0,5 g/kg de proteína antes y otra después de entrenar [Helms 2014].','La deshidratación y la manipulación de electrolitos los últimos días pueden ser peligrosas y no mejoran necesariamente el aspecto [Helms 2014].','Riesgo aumentado de trastornos alimentarios y de imagen corporal en deportes estéticos: vigila señales y deriva si hace falta [Helms 2014].']},
    combat:{label:'Combate', protein:[1.2,2.0], start:{protein:2.0,fatPct:25}, fatPct:[20,35], src:'ISSN25',
      tips:['Durante la bajada de peso, prioriza la proteína: mínimo 1,2-2,0 g/kg, y no bajes de 3-4 g/kg de hidratos [ISSN 2025].','Fuera de campamento, mantente como mucho un 12-15 % por encima de la categoría [ISSN 2025].','Bajada gradual de grasa con déficit moderado; deja el ajuste agudo solo para la semana del combate.']},
    endurance:{label:'Resistencia', protein:[1.2,2.0], start:{protein:1.6,fatPct:25}, fatPct:[20,35], src:'ACSM16',
      tips:['Los hidratos son el combustible clave: ajústalos al volumen de cada día.','Durante el ejercicio: 30-60 g/h de hidratos en sesiones de 1-2,5 h y hasta 90 g/h en más de 2,5 h, con mezcla glucosa + fructosa [ACSM 2016].']},
    team:{label:'Equipo / intermitente', protein:[1.2,2.0], start:{protein:1.7,fatPct:25}, fatPct:[20,35], src:'ACSM16',
      tips:['Más hidratos en días de partido y de entreno intenso; menos en descanso.','Recuperación: hidratos y proteína en la comida posterior al esfuerzo.']},
    health:{label:'Salud', protein:[1.2,2.0], start:{protein:1.4,fatPct:30}, fatPct:[20,35], src:'ACSM16',
      tips:['Prioriza la adherencia: comidas sencillas, verdura, fruta y proteína en cada comida.']}
  };

  /* ---------- Corte de peso en combate [ISSN25] [REALE17] ---------- */
  const WEIGHT_CUT = {
    limits:[{h:72,pct:6.7},{h:48,pct:5.7},{h:24,pct:4.4}],
    waterPct:[2,4],
    offCampPct:[12,15],
    shortRecovery:{hours:6,pct:5},
    rehydration:{fluid:'1-1,5 L/h', sodium:'50-90 mmol/L', carbs:'hasta 60 g/h'},
    strategies:[
      'Bajada crónica de grasa durante el campamento con déficit moderado y proteína alta; el ajuste agudo, solo la última semana.',
      'Dieta baja en fibra (<10 g/día) los últimos 4 días: ≈1-2 % del peso por menos contenido intestinal [ISSN 2025].',
      'Menos hidratos y entreno: el glucógeno y su agua pueden suponer ≈1-2 % del peso [ISSN 2025].',
      'Pérdida de agua (sauna, baño caliente, trajes) solo con supervisión: lo óptimo es ≈2-4 % del peso en las 24 h previas al pesaje [ISSN 2025].',
      'Nunca diuréticos ni laxantes: los diuréticos están prohibidos por el código antidopaje y son peligrosos.'
    ],
    redFlags:['Mareo o desmayo','Confusión o dolor de cabeza fuerte','Calambres intensos','Palpitaciones o pulso muy acelerado','No orinar o orina muy oscura (7-8)','Náuseas o vómitos'],
    urine:[
      [1,'Muy clara'],[2,'Clara'],[3,'Amarillo pálido'],[4,'Amarillo'],[5,'Amarillo oscuro'],[6,'Ámbar'],[7,'Ámbar oscuro'],[8,'Marrón']
    ],
    feelings:[[5,'Muy bien'],[4,'Bien'],[3,'Normal'],[2,'Cansado'],[1,'Muy mal']]
  };

  /* ---------- Suplementos ----------
     dose.type: 'perkg' (se calcula con el peso) o 'fixed'. Ninguna dosis se aplica sin confirmación del profesional. */
  const SUPPLEMENTS = [
    {id:'protein', name:'Proteína en polvo (suero o vegetal)', group:'Proteína', unit:'g', dose:{type:'perkg',min:0.4,max:0.5,per:'toma'},
      timing:'Antes y/o después de entrenar, o para completar la proteína del día', food:'Proteína de suero en polvo',
      evidence:'Útil para llegar a la proteína diaria (1,2-2,0 g/kg [ACSM 2016]). Tomas de 0,4-0,5 g/kg alrededor del entreno [Helms 2014].',
      caution:'Revisa alérgenos (leche, soja). Cuenta en las macros del día.'},
    {id:'creatine', name:'Creatina monohidrato', group:'Rendimiento', unit:'g', dose:{type:'perkg',min:0.1,max:0.1,per:'día',floor:3},
      extras:[{label:'Carga opcional (5-7 días)',perkg:[0.3,0.3],unit:'g',per:'día',note:'repartida en 4 tomas'}],
      timing:'Cada día, a cualquier hora (con una comida si sienta mejor)',
      evidence:'Por peso: 0,1 g/kg/día, la pauta de muchos estudios con entrenamiento de fuerza [Chilibeck 2017] (90 kg → 9 g). Mantenimiento habitual 3-5 g/día; deportistas grandes, 5-10 g/día [ISSN 2017]. Carga opcional: 0,3 g/kg/día durante 5-7 días [ISSN 2017].',
      caution:'Puede subir algo de peso por retención de agua: tenlo en cuenta en deportes con categoría de peso y en la semana del pesaje.'},
    {id:'caffeine', name:'Cafeína', group:'Rendimiento', unit:'mg', dose:{type:'perkg',min:3,max:6,per:'toma'},
      timing:'≈60 min antes del entreno o la competición', single:200, daily:400,
      evidence:'3-6 mg/kg antes del ejercicio [ISSN 2021; COI 2018]. Tomas sueltas de hasta 200 mg y hasta 400 mg/día sin problemas de seguridad en adultos sanos [EFSA 2015].',
      caution:'Por encima de 200 mg por toma, valora la tolerancia individual. Puede alterar el sueño si se toma por la tarde. Embarazo/lactancia: máx. 200 mg/día [EFSA 2015]. Cuenta el café y las bebidas energéticas.'},
    {id:'carbs-intra', name:'Hidratos para el entreno (maltodextrina, ciclodextrina, amilopectina, glucosa + fructosa)', group:'Hidratos', unit:'g/h', dose:{type:'fixed',min:30,max:60,per:'hora'},
      timing:'Durante sesiones de más de ~1 h o en competiciones largas',
      evidence:'30-60 g/h en esfuerzos de 1-2,5 h; hasta 90 g/h en más de 2,5 h con mezcla glucosa + fructosa [ACSM 2016].',
      caution:'La ciclodextrina o la amilopectina no han demostrado claramente ser mejores que la maltodextrina u otros hidratos: elige por tolerancia y precio. Prueba la pauta en entrenamientos. Si es un producto de marca, añádelo como alimento con los datos de su etiqueta.'},
    {id:'electrolytes', name:'Electrolitos · bebida de rehidratación', group:'Hidratación', unit:'ml', dose:{type:'none'},
      timing:'Sesiones largas o con mucho calor; tras el pesaje en deportes de combate',
      evidence:'Tras el pesaje: solución de rehidratación oral a 1-1,5 L/h con 50-90 mmol/L de sodio y después hidratos rápidos, hasta 60 g/h [ISSN 2025].',
      caution:'Ajusta según la sudoración. En personas con hipertensión o enfermedad renal, solo con criterio sanitario.'},
    {id:'beta-alanine', name:'Beta-alanina', group:'Rendimiento', unit:'g', dose:{type:'fixed',min:4,max:6,per:'día'},
      timing:'Repartida en tomas de 2 g o menos, durante al menos 2-4 semanas',
      evidence:'4-6 g/día en tomas ≤2 g durante ≥2-4 semanas; útil en esfuerzos de alta intensidad de ~1-4 min [ISSN 2015].',
      caution:'Puede dar hormigueo en la piel (parestesia), inofensivo; repartir la dosis lo reduce.'},
    {id:'bicarbonate', name:'Bicarbonato sódico', group:'Rendimiento', unit:'g', dose:{type:'perkg',min:0.3,max:0.3,per:'toma'},
      timing:'Antes de esfuerzos muy intensos de 30 s a 12 min; probar antes en entrenamiento',
      evidence:'0,3 g/kg parece la dosis óptima para esfuerzos intensos de 30 s-12 min [ISSN 2021].',
      caution:'Frecuentes molestias digestivas. Aporta mucho sodio. No usar sin haberlo probado en entrenamientos.'},
    {id:'hmb', name:'HMB (β-hidroxi-β-metilbutirato)', group:'Rendimiento', unit:'g', dose:{type:'perkg',min:0.038,max:0.038,per:'día',label:'38 mg/kg'},
      timing:'Repartido en 2-3 tomas, cerca del entreno los días de entrenamiento',
      evidence:'38 mg/kg/día (≈3 g/día) junto a entrenamiento de fuerza [ISSN 2013]. Evidencia más clara en personas poco entrenadas, mayores o en fases de mucha carga o déficit; en entrenados es pequeña.',
      caution:'Posición actualizada en 2025 [ISSN 2025b]: confirma ahí la forma (sal cálcica o ácido libre) y la dosis antes de pautarlo.'},
    {id:'casein', name:'Caseína antes de dormir', group:'Proteína', unit:'g', dose:{type:'fixed',min:30,max:40,per:'toma'},
      timing:'30-60 min antes de acostarse, si falta proteína del día',
      evidence:'30-40 g de caseína antes de dormir aumentan la síntesis proteica nocturna [ISSN 2017b]. Cuenta dentro de la proteína diaria.',
      caution:'Si ya llega a la proteína del día con la dieta, no aporta extra. Revisa alérgenos (leche).'},
    {id:'nitrate', name:'Nitrato (remolacha / zumo de remolacha)', group:'Rendimiento', unit:'mmol', dose:{type:'fixed',min:5,max:15,per:'toma'},
      timing:'Al menos 2,5 h antes del esfuerzo; probar antes en entrenamiento',
      evidence:'≈5-15 mmol de nitrato (unos 300-900 mg) ≥150 min antes del ejercicio; el zumo de remolacha funciona mejor que las sales; sobre todo en esfuerzos de 2-10 min [Delphi 2022; revisión 2025].',
      caution:'Efecto menor en personas muy entrenadas (VO2 pico >60 ml/kg/min). Puede teñir la orina de rosa (inofensivo). Enjuagues bucales antisépticos reducen el efecto. Revisa la etiqueta del producto para los mmol reales.'},
    {id:'custom', name:'Otro suplemento', group:'Otros', unit:'', dose:{type:'none'}, timing:'', evidence:'', caution:''}
  ];
  const SUPPLEMENT_NOTE = 'Solo unos pocos suplementos tienen buena evidencia de mejora del rendimiento (entre ellos cafeína, creatina, tampones como el bicarbonato o la beta-alanina, y nitratos), la respuesta varía entre personas y deben probarse antes en entrenamientos. Algunos productos pueden estar contaminados con sustancias prohibidas: en deportistas federados o con controles, usa marcas con certificación de terceros [COI 2018].';
  const DAYS = {all:'Todos los días', train:'Días de entreno', rest:'Días de descanso', comp:'Día de competición'};

  const SOURCES = {
    ACSM16:'Thomas, Erdman y Burke (2016). Nutrition and Athletic Performance. AND/DC/ACSM.',
    HELMS14:'Helms, Aragon y Fitschen (2014). Natural bodybuilding contest preparation. JISSN.',
    ISSN25:'Ricci et al. (2025). ISSN: nutrición y corte de peso en MMA y deportes de combate.',
    REALE17:'Reale, Slater y Burke (2017). Acute-weight-loss strategies for combat sports.',
    EFSA15:'EFSA (2015). Scientific opinion on the safety of caffeine.',
    IOC18:'Maughan et al. (2018). Consenso del COI sobre suplementos.',
    IRAKI19:'Iraki, Fitschen, Espinar y Helms (2019). Nutrition recommendations for bodybuilders in the off-season. Sports.',
    GARTHE11:'Garthe et al. (2011). Dos ritmos de pérdida de peso (0,7 % vs 1,4 %/semana) en deportistas de élite. IJSNEM.',
    PEOS21:'Peos et al. (2021). Dieta continua frente a intermitente en personas entrenadas: ensayo ICECAP. Med Sci Sports Exerc.',
    BYRNE18:'Byrne et al. (2018). Restricción intermitente en hombres con obesidad: estudio MATADOR. Int J Obes.',
    ISSN13:'Wilson et al. (2013). ISSN position stand: β-hydroxy-β-methylbutyrate (HMB). JISSN 10:6.',
    ISSN25b:'Position stand ISSN sobre HMB (2025). JISSN 22(1):2434734.',
    ISSN17:'Kreider et al. (2017). ISSN position stand: safety and efficacy of creatine supplementation. JISSN 14:18.',
    ISSN17b:'Jäger et al. (2017). ISSN position stand: protein and exercise. JISSN 14:20.',
    DELPHI22:'Consenso Delphi de expertos sobre nitrato dietético y rendimiento (2022). Sports Med.',
    CAMPBELL20:'Campbell et al. (2020). Recargas de hidratos y masa libre de grasa en personas entrenadas. J Funct Morphol Kinesiol.'
  };

  /* Ritmos de cambio de peso de referencia (% del peso corporal por semana). */
  const WEIGHT_RATES = {
    loss:{min:0.5, max:1.0, src:'HELMS14', text:'Pérdida de ~0,5-1 % del peso por semana para conservar músculo [Helms 2014].'},
    gain:{min:0.25, max:0.5, src:'IRAKI19', text:'Ganancia de ~0,25-0,5 % del peso por semana en principiantes e intermedios; más lento en avanzados [Iraki 2019].'}
  };

  /* Estrategias de corte de peso (fase de pérdida de grasa) hasta un peso objetivo.
     rate = % del peso corporal por semana (rango); cycle = semanas de déficit + semanas en mantenimiento;
     refeed = días por semana con más hidratos en mantenimiento. Para la semana del pesaje en deportes con
     categoría se usa el módulo de corte agudo (WEIGHT_CUT, ISSN 2025): esto es la fase previa, de semanas o meses. */
  const CUT_STRATEGIES = {
    slow:{label:'Progresivo (conservar músculo)', rate:[0.5,0.7], cycle:null, refeed:0, src:['GARTHE11','HELMS14'],
      text:'Perder ~0,7 % del peso por semana permitió aumentar la masa magra (+2,1 %) y la fuerza en deportistas de élite que entrenaban fuerza; con 1,4 % por semana la masa magra no cambió [Garthe 2011]. Rango recomendado para conservar músculo: 0,5-1 %/semana [Helms 2014].'},
    standard:{label:'Estándar', rate:[0.7,1.0], cycle:null, refeed:0, src:['HELMS14'],
      text:'Ritmo de ~0,5-1 % del peso por semana para conservar masa muscular durante la definición [Helms 2014].'},
    fast:{label:'Rápido (con fecha límite)', rate:[1.0,1.4], cycle:null, refeed:0, src:['GARTHE11'], warn:true,
      text:'Con ~1,4 % por semana se pierde peso antes, pero en deportistas de élite la masa magra no aumentó y la pérdida de grasa fue menor que con 0,7 % [Garthe 2011]. Úsalo solo si hay una fecha que lo exige y durante poco tiempo.'},
    breaks:{label:'Con pausas de dieta (3 + 1)', rate:[0.5,1.0], cycle:[3,1], refeed:0, src:['PEOS21','HELMS14'],
      text:'3 semanas de déficit y 1 semana en mantenimiento. En personas que entrenaban fuerza dio la misma pérdida de grasa y conservación de músculo que la dieta continua, con menos hambre [Peos 2021]. Tarda más en llegar al objetivo.'},
    breaks2:{label:'Con pausas largas (2 + 2)', rate:[0.5,1.0], cycle:[2,2], refeed:0, src:['BYRNE18'],
      text:'2 semanas de déficit y 2 en mantenimiento. En hombres con obesidad se perdió más grasa que con la dieta continua [Byrne 2018]; en otro ensayo de 12 meses no hubo diferencias. Casi duplica la duración.'},
    refeeds:{label:'Con recargas (5 + 2 días)', rate:[0.5,1.0], cycle:null, refeed:2, src:['CAMPBELL20','HELMS14'],
      text:'5 días de déficit y 2 días por semana en mantenimiento subiendo los hidratos. En un ensayo pequeño se conservó algo más de masa libre de grasa [Campbell 2020], pero un reanálisis lo limitó a la masa libre de grasa seca: evidencia débil. Útil sobre todo por adherencia.'}
  };

  global.JRGuides = {CUT_STRATEGIES, WEIGHT_RATES, SPORT_GROUPS, SPORTS, VOLUME, PROFILES, WEIGHT_CUT, SUPPLEMENTS, SUPPLEMENT_NOTE, DAYS, SOURCES};
})(window);

/* 1.33.0 · Guía para comer fuera (página del cliente y app). Consejos prácticos y cualitativos: sin cifras de kcal
   inventadas. Las raciones «con la mano» son una referencia visual orientativa, no una medida exacta. */
window.JR_EATING_OUT = {
  general: [
    'Elige un plato con proteína (carne o pescado a la plancha, al horno o a la parrilla, huevos o legumbre) y acompáñalo de verdura o ensalada.',
    'Pide las salsas y los aliños aparte: el aceite y las salsas son lo que más kcal añade sin que se note.',
    'Mejor plancha, horno, vapor, parrilla o guiso que frito, rebozado o empanado.',
    'Pan: si tu plan lleva hidratos en esa comida, una porción; si no, pide que no lo traigan a la mesa.',
    'Bebida: agua, agua con gas, café, infusión o refresco sin azúcar. El alcohol aporta kcal sin nutrientes y empeora la recuperación: si bebes, que sea poco.',
    'Postre: fruta, yogur o café. Si te apetece un dulce, compártelo.',
    'Come despacio y para cuando estés saciado: no hace falta terminar el plato.',
    'Si te sales del plan, no compenses saltándote comidas: vuelve al plan en la siguiente y apúntalo en «Me he salido del plan».'
  ],
  hand: [['🖐️ Proteína','la palma de tu mano (grosor y tamaño)'],['✊ Hidratos (arroz, pasta, patata)','tu puño cerrado'],['👍 Grasa (aceite, frutos secos, queso)','tu pulgar'],['🥗 Verdura','dos puños o más']],
  places: [
    {id:'menu', icon:'🍽️', name:'Menú del día', best:['De primero: ensalada, verduras, legumbres, gazpacho o crema de verduras','De segundo: pescado, pollo, lomo o ternera a la plancha con ensalada o verdura','Postre: fruta, yogur o café'], limit:['Primeros de pasta o arroz muy cargados junto a segundos con patatas fritas','Fritos, rebozados y guisos con mucha salsa'], tip:'Cambia las patatas fritas por ensalada o verdura: en casi todos los menús se puede pedir.'},
    {id:'tapas', icon:'🍢', name:'Bar de tapas y raciones', best:['Pulpo, mejillones al vapor, gambas a la plancha, calamar a la plancha','Boquerones en vinagre, ensaladilla «de la casa» compartida, pimientos de padrón','Jamón o lomo, tortilla en porción pequeña'], limit:['Croquetas, bravas, rabas y fritura','Mucho pan con todo'], tip:'Pide raciones para compartir y empieza por las de pescado y verdura.'},
    {id:'grill', icon:'🥩', name:'Asador o parrilla', best:['Solomillo, entrecot limpio, secreto en porción pequeña, pollo o pescado a la brasa','Verduras o pimientos asados, ensalada, patata asada'], limit:['Chorizo, morcilla, panceta y chuletas con mucha grasa','Salsas tipo chimichurri o roquefort en abundancia'], tip:'Una pieza de carne del tamaño de tu palma (o dos si tu plan lo permite) y mucha verdura.'},
    {id:'fish', icon:'🐟', name:'Marisquería o restaurante de pescado', best:['Pescado a la plancha, al horno o a la sal','Marisco cocido o a la plancha, almejas, mejillones','Ensalada o verdura a la plancha'], limit:['Fritura de pescado, rebozados','Arroces muy grasos o con alioli'], tip:'Es de las mejores opciones fuera de casa: proteína de calidad y fácil de cocinar sin grasa.'},
    {id:'italian', icon:'🍕', name:'Italiano o pizzería', best:['Pasta con salsa de tomate, marinera o con verduras y pollo','Pizza de masa fina con verduras, jamón york o pollo (compártela con ensalada)','Carpaccio, ensalada caprese'], limit:['Salsas de nata (carbonara, cuatro quesos)','Pizzas con doble queso, pepperoni o rellenas','Pan de ajo'], tip:'Pide una pizza para dos y una ensalada grande para compartir.'},
    {id:'japanese', icon:'🍣', name:'Japonés o sushi', best:['Sashimi, nigiris, makis sencillos','Edamame, sopa de miso, ensalada de algas','Pescado o pollo a la plancha (teriyaki con poca salsa)'], limit:['Rolls con tempura, queso crema o salsas de mayonesa','Mucha salsa de soja (muy salada)'], tip:'Combina sashimi (proteína) con algunas piezas de arroz para cuadrar los hidratos.'},
    {id:'asian', icon:'🥢', name:'Chino, wok o tailandés', best:['Salteados de pollo, ternera o gambas con verduras','Arroz blanco al vapor, sopas claras','Pescado al vapor'], limit:['Rebozados (pollo al limón, cerdo agridulce), rollitos fritos','Arroz tres delicias y tallarines fritos en ración grande','Curris con mucha leche de coco'], tip:'Pide el salteado con salsa aparte y arroz blanco en lugar de frito.'},
    {id:'mexican', icon:'🌮', name:'Mexicano', best:['Tacos o fajitas de pollo, ternera o pescado con verduras','Frijoles, pico de gallo, guacamole en poca cantidad','Burrito bowl (sin tortilla) con proteína, arroz y verduras'], limit:['Nachos con queso, chimichangas y quesadillas grandes','Nata agria y mucho queso fundido'], tip:'Tortillas de maíz mejor que de trigo y la salsa de tomate antes que la de queso.'},
    {id:'burger', icon:'🍔', name:'Hamburguesería', best:['Hamburguesa sencilla de ternera o pollo a la plancha con lechuga y tomate','Ensalada como acompañamiento','Pan normal o sin pan (en lechuga)'], limit:['Doble carne con bacon y queso','Patatas fritas grandes, aros de cebolla','Batidos y refrescos con azúcar'], tip:'Una hamburguesa sencilla y patatas pequeñas para compartir, o ensalada.'},
    {id:'kebab', icon:'🥙', name:'Kebab o comida turca', best:['Plato de kebab de pollo con ensalada y salsa de yogur aparte','Durum o pita de pollo con mucha verdura','Falafel al horno si lo tienen, hummus'], limit:['Salsas de ajo y picante en abundancia','Patatas fritas y kebab mixto en plato grande'], tip:'Pita mejor que durum (menos pan) y la salsa aparte.'},
    {id:'indian', icon:'🍛', name:'Indio', best:['Pollo o pescado tandoori, tikka (asado)','Dal (lentejas), chana (garbanzos), verduras al curry de tomate','Arroz basmati blanco'], limit:['Curris con nata o mantequilla (korma, butter chicken)','Pan naan con mantequilla o queso, samosas y pakoras fritas'], tip:'Tandoori con arroz y un plato de legumbre para compartir.'},
    {id:'fastfood', icon:'🍗', name:'Comida rápida', best:['Ensaladas con pollo a la plancha','Wrap o bocadillo de pollo a la plancha','Agua o refresco sin azúcar'], limit:['Menús grandes, pollo frito y nuggets','Salsas, postres y batidos'], tip:'Elige el menú más pequeño y cambia las patatas por ensalada si se puede.'},
    {id:'cafe', icon:'☕', name:'Cafetería o desayuno fuera', best:['Tostada de pan integral con tomate y aceite, con jamón o pavo','Tostada con huevo o tortilla francesa','Café con leche, yogur o fruta'], limit:['Bollería (cruasán, napolitana, magdalenas)','Zumos y batidos con azúcar'], tip:'La tostada con tomate y jamón es de lo mejor que puedes pedir.'},
    {id:'travel', icon:'⛽', name:'De viaje: gasolinera o supermercado', best:['Sándwich de pavo o pollo, ensalada envasada con proteína','Yogur natural o skyr, fruta, frutos secos naturales (un puñado)','Atún en lata, queso fresco, tortitas de arroz'], limit:['Bollería industrial, patatas de bolsa y chocolatinas','Bebidas energéticas y refrescos con azúcar'], tip:'Mira la etiqueta: busca proteína y poca grasa saturada y azúcar.'},
    {id:'event', icon:'🎉', name:'Bodas, comuniones y celebraciones', best:['Disfruta del plato principal y de la compañía','Entrantes de jamón, marisco y queso en poca cantidad','Agua entre bebida y bebida'], limit:['Repetir en el cóctel y el postre','Alcohol en cantidad'], tip:'Es un día: no hace falta compensar. Mañana vuelves al plan con normalidad.'},
    {id:'poke', icon:'🥗', name:'Poke, ensaladas y «healthy»', best:['Bowl con base de arroz o quinoa, proteína (salmón, atún, pollo, tofu) y mucha verdura','Ensaladas con proteína'], limit:['Toppings fritos (cebolla crujiente, tempura) y salsas de mayonesa','Doble de aguacate y frutos secos si tu plan es bajo en grasa'], tip:'«Healthy» no siempre es ligero: vigila salsas y toppings.'}
  ]
};

/* 1.34.0 · Retos semanales para el cliente. Hábitos sencillos; las cifras llevan su fuente. Se supera con 5 de 7 días.
   Si el profesional no elige uno, la página del cliente rota la lista: un reto distinto cada semana (lunes a domingo). */
window.JR_CHALLENGES = [
  {id:'water', icon:'💧', title:'Agua en cada comida', how:'Bebe al menos un vaso de agua con cada comida y lleva una botella contigo durante el día.'},
  {id:'fruitveg', icon:'🥦', title:'5 raciones de fruta y verdura', how:'Llega a unos 400 g al día entre fruta y verdura (unas 5 raciones), como recomienda la OMS.', src:'OMS, alimentación sana'},
  {id:'sleep', icon:'😴', title:'Dormir 7 horas o más', how:'Acuéstate a una hora que te deje dormir 7 horas o más; los adultos necesitan al menos 7 h por noche.', src:'AASM y SRS, 2015'},
  {id:'walk', icon:'🚶', title:'Caminar 30 minutos', how:'Suma 30 minutos de paseo a buen ritmo (puedes partirlo en ratos de 10). La OMS recomienda 150-300 minutos de actividad moderada a la semana.', src:'OMS, 2020'},
  {id:'nosugar', icon:'🥤', title:'Cero bebidas azucaradas', how:'Nada de refrescos, zumos envasados ni bebidas energéticas con azúcar. Agua, agua con gas, café, infusiones o refrescos sin azúcar.'},
  {id:'protein', icon:'🍗', title:'Proteína en cada comida', how:'Que cada comida del día lleve su fuente de proteína: huevo, lácteo, carne, pescado, legumbre o tofu, como marca tu plan.'},
  {id:'noscreens', icon:'📵', title:'Comer sin pantallas', how:'Come sin móvil ni tele: con atención, despacio y notando cuándo estás saciado.'},
  {id:'cook', icon:'👨‍🍳', title:'Cocinar la cena en casa', how:'Prepara tú la cena cada día, siguiendo una de las opciones de tu plan.'},
  {id:'noalcohol', icon:'🚫', title:'Semana sin alcohol', how:'Ni cerveza, ni vino, ni copas. Mejora el descanso y la recuperación.'},
  {id:'slow', icon:'🐢', title:'Comer despacio', how:'Suelta los cubiertos entre bocado y bocado y mastica bien. Para cuando estés a gusto, sin terminar el plato por obligación.'},
  {id:'veg2', icon:'🥗', title:'Verdura en comida y cena', how:'Que la comida y la cena lleven siempre verdura o ensalada.'},
  {id:'plan', icon:'📋', title:'Plan completo', how:'Haz todas las comidas del plan del día y márcalas como hechas.'},
  // 1.35.0
  {id:'breakfast', icon:'🍳', title:'Desayuno del plan', how:'Desayuna cada día una de las opciones de tu plan, sin saltártelo ni improvisar.'},
  {id:'prep', icon:'🥡', title:'Llevar la comida preparada', how:'Prepara la noche antes (o el domingo) lo que vas a comer fuera de casa al día siguiente.'},
  {id:'stairs', icon:'🪜', title:'Escaleras siempre', how:'Usa las escaleras en lugar del ascensor o las escaleras mecánicas cada vez que puedas.'},
  {id:'nosnack', icon:'🍫', title:'Sin picoteo entre horas', how:'Nada fuera de las comidas del plan: si tienes hambre, agua, infusión o una fruta si tu plan la lleva.'},
  {id:'bedtime', icon:'📴', title:'Pantallas fuera antes de dormir', how:'Deja el móvil y la tele 30 minutos antes de acostarte: lee, estira o prepara el día siguiente.'},
  {id:'legumes', icon:'🫘', title:'Legumbre 3 veces esta semana', how:'Come legumbre (lentejas, garbanzos, alubias, guisantes o soja) al menos 3 días; marca los días que la comas. La guía de la AESAN recomienda al menos 4 raciones por semana.', src:'AESAN, 2022', goal:3},
  {id:'fish', icon:'🐟', title:'Pescado 3 veces esta semana', how:'Come pescado al menos 3 días, y que alguno sea azul (sardina, caballa, salmón, boquerón). La AESAN recomienda 3 o más raciones por semana.', src:'AESAN, 2022', goal:3},
  {id:'stretch', icon:'🧘', title:'10 minutos de movilidad', how:'Dedica 10 minutos a estiramientos o movilidad, por ejemplo al levantarte o antes de dormir.'},
  {id:'weigh', icon:'⚖️', title:'Pesar las raciones', how:'Usa la báscula de cocina en las comidas de casa para aprender cómo son las cantidades de tu plan.'},
  {id:'shopping', icon:'🛒', title:'Compra con lista', how:'Haz la compra solo con la lista de tu plan (botón «Lista de la compra») y sin ir con hambre. Marca el día que compres y los que no compres nada fuera de la lista.'},
  {id:'mindful', icon:'🙏', title:'Hambre de verdad', how:'Antes de comer algo fuera del plan, pregúntate si es hambre o es aburrimiento, estrés o costumbre. Espera 10 minutos con un vaso de agua.'},
  {id:'outdoor', icon:'🌳', title:'Un rato al aire libre', how:'Sal al exterior al menos 20 minutos al día: paseo, terraza o parque. Si puedes, con luz de la mañana.'}
];
window.JR_CHALLENGE_GOAL = 5;
window.JR_WEEK_KEY = function(d){ const x=new Date(d||new Date()); x.setHours(12,0,0,0); const wd=(x.getDay()+6)%7; x.setDate(x.getDate()-wd); return x.toISOString().slice(0,10); };
window.JR_CHALLENGE_AUTO = function(weekKey){ const L=window.JR_CHALLENGES; const n=Math.round(new Date(`${weekKey}T12:00:00`).getTime()/(7*864e5)); return L[((n%L.length)+L.length)%L.length]; };
