'use strict';
/* JR Training Performance · Base de alimentos orientativa JR (valores por 100 g o 100 ml).
   Compartida por la app y la página del cliente. Orden fijo: el id de cada alimento es f-<posición>; no reordenar ni borrar.
   Formato: [nombre, categoría, kcal, proteína, hidratos, grasa, unidad, usos]. Valores orientativos: contrastar con etiquetas. */
window.JR_BASE_FOODS = [
  // name, category, kcal, protein, carbs, fat, unit, meal-tags
  ['Pechuga de pollo cocinada','protein',165,31,0,3.6,'g',['lunch','dinner']],
  ['Pechuga de pavo cocinada','protein',135,29,0,1.5,'g',['lunch','dinner']],
  ['Ternera magra cocinada','protein',190,29,0,7,'g',['lunch','dinner']],
  ['Merluza','protein',86,18,0,1.5,'g',['lunch','dinner']],
  ['Bacalao','protein',82,18,0,0.7,'g',['lunch','dinner']],
  ['Salmón','protein',208,20,0,13,'g',['lunch','dinner']],
  ['Atún al natural escurrido','protein',116,26,0,1,'g',['lunch','dinner','snack']],
  ['Huevo entero','protein',143,13,0.7,9.5,'g',['breakfast','lunch','dinner']],
  ['Claras de huevo','protein',52,11,0.7,0.2,'ml',['breakfast','snack']], // líquidas (brick): se miden en ml; 1 ml ≈ 1 g (diferencia < 4 %)
  ['Proteína de suero en polvo','protein',400,80,8,5,'g',['breakfast','snack']],
  ['Skyr natural','protein',63,11,4,0.2,'g',['breakfast','snack']],
  ['Yogur griego 0%','protein',59,10,3.6,0.2,'g',['breakfast','snack']],
  ['Queso fresco batido 0%','protein',46,8,3.5,0.2,'g',['breakfast','snack']],
  ['Requesón / cottage bajo en grasa','protein',82,12,3,2.5,'g',['breakfast','snack']],
  ['Fiambre de pavo alto en carne','protein',105,22,2,1.5,'g',['breakfast','snack']],
  ['Tofu firme','protein',145,16,3,8.7,'g',['lunch','dinner']],
  ['Arroz blanco seco','carb',360,7,79,0.7,'g',['breakfast','lunch','dinner']],
  ['Arroz integral seco','carb',370,7.5,77,2.7,'g',['lunch','dinner']],
  ['Pasta seca','carb',357,13,72,1.5,'g',['lunch','dinner']],
  ['Avena','carb',389,16.9,66.3,6.9,'g',['breakfast','snack']],
  ['Pan integral','carb',247,9,43,3.4,'g',['breakfast','snack','dinner']],
  ['Patata cocida','carb',87,1.9,20.1,0.1,'g',['lunch','dinner']],
  ['Boniato asado','carb',90,2,20.7,0.2,'g',['lunch','dinner']],
  ['Tortitas de arroz','carb',387,8,81,3,'g',['breakfast','snack']],
  ['Quinoa seca','carb',368,14,64,6,'g',['lunch','dinner']],
  ['Plátano','fruitveg',89,1.1,22.8,0.3,'g',['breakfast','snack']],
  ['Frutos rojos','fruitveg',50,1,12,0.3,'g',['breakfast','snack']],
  ['Manzana','fruitveg',52,0.3,14,0.2,'g',['breakfast','snack']],
  ['Brócoli','fruitveg',35,2.4,7.2,0.4,'g',['lunch','dinner']],
  ['Calabacín','fruitveg',17,1.2,3.1,0.3,'g',['lunch','dinner']],
  ['Zanahoria','fruitveg',41,0.9,9.6,0.2,'g',['lunch','dinner']],
  ['Tomate','fruitveg',18,0.9,3.9,0.2,'g',['lunch','dinner']],
  ['Espinacas','fruitveg',23,2.9,3.6,0.4,'g',['lunch','dinner']],
  ['Aceite de oliva virgen extra','fat',884,0,0,100,'g',['breakfast','lunch','snack','dinner']],
  ['Almendras','fat',579,21.2,21.7,49.9,'g',['breakfast','snack']],
  ['Nueces','fat',654,15.2,13.7,65.2,'g',['breakfast','snack']],
  ['Crema de cacahuete 100%','fat',588,25,20,50,'g',['breakfast','snack']],
  ['Aguacate','fat',160,2,8.5,14.7,'g',['breakfast','lunch','dinner']],
  ['Leche semidesnatada','other',47,3.2,4.8,1.6,'ml',['breakfast','snack']],
  ['Bebida de soja sin azúcar','other',33,3.3,0.7,1.8,'ml',['breakfast','snack']],
  ['Miel','other',304,0.3,82.4,0,'g',['breakfast','snack']],
  ['Chocolate negro 85%','other',600,10,19,52,'g',['breakfast','snack']],
  // 1.16.0 · Añadidos al final (no reordenar). Fuente de cada valor en el comentario. Los de marca varían entre
  // fabricantes: comprobar la etiqueta del producto que use el cliente.
  ['Piña natural','fruitveg',50,0.5,11.5,0,'g',['breakfast','snack']],            // MAPA, ficha «Piña» (consenso SENC 2011), porción comestible
  ['Melocotón','fruitveg',41,0.6,9,0,'g',['breakfast','snack']],                  // MAPA, ficha «Melocotón» (Moreiras y col. 2013), porción comestible
  ['Tomate frito sin azúcar añadido','other',65,1.5,6.5,3.5,'g',['lunch','dinner']], // OCU, comparador nutricional · Hacendado sin azúcares añadidos
  ['Hummus clásico','fat',301,6.4,8.7,25.5,'g',['breakfast','snack','lunch','dinner']], // FatSecret España · Hacendado «Hummus clásico» (comprobar etiqueta)
  ['Pan de pita','carb',254,9.3,50.8,1,'g',['lunch','dinner','snack']],             // FatSecret España · Hacendado «Pan de pita original» (comprobar etiqueta)
  ['Tortillas de maíz','carb',253,5,45.1,4.5,'g',['lunch','dinner']],               // FatSecret España y Open Food Facts · Old El Paso «Tortillas maíz»
  ['Soja texturizada (seca)','protein',364,50,30,4,'g',['lunch','dinner']],          // Directo al Paladar, valores típicos por 100 g en seco (comprobar etiqueta)
  ['Edamame (sin vaina)','protein',145,12,3.3,7.6,'g',['lunch','dinner','snack']],   // FatSecret España · Hacendado «Edamame» (comprobar etiqueta)
  ['Queso rallado light','protein',275,26,1,19,'g',['lunch','dinner']],             // FatSecret España · Hacendado «Queso rallado light» (comprobar etiqueta)
  ['Yogur proteico natural','protein',63,11,4.2,0.2,'g',['breakfast','snack']]      // FatSecret España · Hacendado «Yogur +Proteínas natural» (comprobar etiqueta)
];

/* Medidas caseras ORIENTATIVAS para mostrar «6 tortitas», «≈ ½ plátano mediano»…
   [singular, plural, gramos (o ml) por unidad, 1 = solo unidades enteras]. El peso real cambia según la marca y
   el tamaño: comprueba el envase o pesa. El profesional puede cambiarlas en cada alimento (Alimentos → Editar). */
window.JR_PORTIONS = {
  'Huevo entero':['huevo','huevos',50,1],                       // huevo M sin cáscara
  'Huevo de gallina, hervido, duro':['huevo','huevos',50,1],
  'Claras de huevo':['clara','claras',30,0],
  'Proteína de suero en polvo':['cacito','cacitos',30,0],
  'Fiambre de pavo alto en carne':['loncha','lonchas',15,0],
  'Atún al natural escurrido':['lata pequeña','latas pequeñas',55,0],
  'Skyr natural':['tarrina','tarrinas',150,0],
  'Yogur griego 0%':['tarrina','tarrinas',125,0],
  'Pan integral':['rebanada de molde','rebanadas de molde',30,0],
  'Tortitas de arroz':['tortita','tortitas',7.5,1],
  'Plátano':['plátano mediano','plátanos medianos',120,0],
  'Manzana':['manzana mediana','manzanas medianas',150,0],
  'Aguacate':['aguacate mediano','aguacates medianos',140,0],
  'Aceite de oliva virgen extra':['cucharada','cucharadas',10,0],
  'Crema de cacahuete 100%':['cucharada','cucharadas',15,0],
  'Miel':['cucharadita','cucharaditas',7,0],
  'Almendras':['puñado','puñados',25,0],
  'Nueces':['puñado','puñados',25,0],
  'Leche semidesnatada':['vaso','vasos',250,0],
  'Bebida de soja sin azúcar':['vaso','vasos',250,0],
  'Queso rallado light':['puñadito','puñaditos',20,0],
  'Hummus clásico':['cucharada','cucharadas',15,0]
};
/* Texto de la medida casera para una cantidad: «6 tortitas», «≈ 1½ cacitos», «≈ ½ plátano mediano». */
window.JRPortionText = function(spec, qty){
  if(!Array.isArray(spec) || !(Number(spec[2]) > 0) || !(Number(qty) > 0)) return '';
  const n = Number(qty) / Number(spec[2]);
  if(n < 0.2 || n > 300) return '';
  const FR = {0.25:'¼', 0.5:'½', 0.75:'¾'};
  let q, txt;
  if(n < 0.875){ q = Math.max(0.25, Math.round(n*4)/4); txt = FR[q]; }
  else { q = Math.round(n*2)/2; txt = Number.isInteger(q) ? String(q) : `${Math.floor(q)}½`; }
  const exact = Math.abs(n - q) < 0.03;
  return `${exact ? '' : '≈ '}${txt} ${q > 1 ? spec[1] : spec[0]}`;
};

/* 1.30.0 · Lista de la compra por pasillos del supermercado (app y página del cliente). Solo ordena: no cambia cantidades.
   Se decide por el nombre del alimento; si no encaja en nada, por su categoría. */
window.JR_SHOP_SECTIONS = ['Carnicería y charcutería','Pescadería','Huevos y lácteos','Frutas y verduras','Pan, arroz, pasta y cereales','Legumbres y tofu','Conservas','Despensa (aceites, frutos secos y otros)','Otros'];
window.JR_SHOP_SECTION = function(name, cat){
  const n = String(name||'').toLowerCase();
  const R = [
    [6, /\blata\b|conserva|escurrid|al natural|en aceite|\bbote\b|en salmuera/],
    [2, /huevo|\bclaras?\b|leche|yogur|skyr|queso|reques|cottage|k[eé]fir|\bnata\b|mantequilla|bebida de (soja|avena|almendra|arroz)|batido/],
    [1, /merluza|bacalao|salm[oó]n|at[uú]n|sardina|caballa|bonito|lenguado|gamba|langostino|mejill|pulpo|calamar|sepia|dorada|lubina|trucha|boquer[oó]n|pescad|marisc|rape|anchoa|abadejo|panga|perca/],
    [0, /pollo|pavo|ternera|cerdo|\blomo\b|solomillo|cordero|conejo|carne|jam[oó]n|fiambre|chorizo|salchich|hamburgues|pechuga|muslo|bac[o]n|beic[oó]n|\bvaca\b|buey|cecina|lacón/],
    [5, /lenteja|garbanzo|alubia|jud[ií]as? (blanca|pinta|roja|negra)|guisante|soja texturizada|\btofu\b|tempeh|hummus|seit[aá]n|edamame|\bhaba/],
    [3, /fruta|verdura|pl[aá]tano|manzana|\bpera\b|naranja|mandarina|fresa|frutos rojos|kiwi|\buva|pi[ñn]a|melocot|mango|sand[ií]a|mel[oó]n|tomate(?! frito)|lechuga|espinaca|br[oó]coli|calabac|zanahoria|pimiento|cebolla|\bajo\b|patata|boniato|batata|berenjena|pepino|champi|seta|aguacate|lim[oó]n|jud[ií]a verde|coliflor|calabaza|acelga|alcachofa|esp[aá]rrago|r[uú]cula|apio|puerro|cereza|ar[aá]ndano|frambuesa|ensalada|r[aá]bano|remolacha|kale|col\b|repollo|lombarda/],
    [4, /\bpan\b|tortita|tortillas? de (ma[ií]z|trigo)|avena|arroz|pasta|quinoa|cusc[uú]s|s[eé]mola|harina|cereal|copos|biscote|\bpita\b|wrap|bulgur|boulgour|ma[ií]z|gnocchi|noodle|fideo/],
    [7, /aceite|almendra|\bnuez|nueces|cacahuete|crema de|anacardo|pistacho|avellana|semilla|ch[ií]a|s[eé]samo|\bmiel\b|chocolate|cacao|especia|vinagre|salsa|tomate frito|mostaza|prote[ií]na|suero|caldo|edulcorante|mermelada|az[uú]car|caf[eé]|\bt[eé]\b|creatina|sirope|pasas|d[aá]til|orejones/]
  ];
  for (const [i, re] of R) if (re.test(n)) return i;
  const c = String(cat||'');
  return ({protein:0, p:0, carb:4, c:4, fat:7, f:7, fruitveg:3, v:3})[c] ?? 8;
};
