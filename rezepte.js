"use strict";
/* Rezepte: Gerichte vorschlagen, die zum Rest des Tages passen.
   Vorbild: Habite und GetYourMacros (Gericht passend zu dem, was heute noch übrig ist), Macrostax (Portion wird angepasst),
   Plamaco (gekocht → direkt eintragen), Macro Recipe (Einkaufsliste). Nährwerte werden aus den Zutaten berechnet,
   damit Rezept und Eintrag immer zusammenpassen. Alle Werte sind Richtwerte pro 100 g (roh bzw. wie gekauft). */

// id: [Name, kcal, Eiweiß, Kohlenhydrate, Fett, Stück-Gramm, Einzahl, Mehrzahl, Merkmale]  Merkmale: f = Fleisch/Fisch, ml = Flüssigkeit, g = ganze Stück
const ZUTATEN = {
  haferflocken: ["Haferflocken", 370, 13.5, 58.7, 7],
  skyr: ["Skyr", 63, 11, 4, 0.2],
  magerquark: ["Magerquark", 67, 12, 4, 0.3],
  joghurt: ["Naturjoghurt 1,5 %", 47, 3.5, 4.5, 1.5],
  milch: ["Milch 1,5 %", 47, 3.4, 4.9, 1.5, 0, "", "", "ml"],
  ei: ["Eier", 143, 12.6, 0.7, 9.5, 55, "Ei", "Eier", "g"],
  vollkornbrot: ["Vollkornbrot", 215, 7, 39, 1.2, 50, "Scheibe Vollkornbrot", "Scheiben Vollkornbrot", "g"],
  broetchen: ["Brötchen", 270, 9, 53, 1.9, 60, "Brötchen", "Brötchen", "g"],
  wrap: ["Weizen-Tortilla", 300, 8.5, 50, 7, 62, "Wrap", "Wraps", "g"],
  reis: ["Reis (roh)", 350, 7, 78, 0.6],
  nudeln: ["Nudeln (roh)", 356, 12.5, 71, 1.5],
  kartoffeln: ["Kartoffeln", 77, 2, 17, 0.1],
  gnocchi: ["Gnocchi (Kühlregal)", 150, 3.5, 32, 0.5],
  couscous: ["Couscous (roh)", 360, 12.5, 72, 1],
  mehl: ["Weizenmehl", 343, 10, 71, 1],
  haehnchen: ["Hähnchenbrust", 110, 23, 0, 1.5, 0, "", "", "f"],
  pute: ["Putenbrust", 107, 24, 0, 1, 0, "", "", "f"],
  rinderhack: ["Rinderhack", 205, 20, 0, 14, 0, "", "", "f"],
  schweinefilet: ["Schweinefilet", 117, 21.5, 0, 3.5, 0, "", "", "f"],
  lachs: ["Lachsfilet", 200, 20, 0, 13, 125, "Lachsfilet", "Lachsfilets", "f"],
  thunfisch: ["Thunfisch im eigenen Saft (abgetropft)", 110, 25, 0, 1, 150, "Dose Thunfisch", "Dosen Thunfisch", "f"],
  kochschinken: ["Kochschinken", 115, 19, 1, 4, 0, "", "", "f"],
  putenaufschnitt: ["Putenbrust-Aufschnitt", 105, 20, 1.5, 2, 0, "", "", "f"],
  fischstaebchen: ["Fischstäbchen", 200, 13, 17, 9, 30, "Fischstäbchen", "Fischstäbchen", "f g"],
  wiener: ["Wiener Würstchen", 280, 13, 1, 25, 50, "Wiener", "Wiener", "f g"],
  feta: ["Feta", 250, 16, 0.7, 20],
  mozzarella: ["Mozzarella light", 165, 19, 1, 9, 125, "Kugel Mozzarella light", "Kugeln Mozzarella light"],
  gouda: ["Gouda (gerieben)", 356, 25, 0, 28],
  parmesan: ["Parmesan", 390, 33, 0, 28],
  huettenkaese: ["Körniger Frischkäse", 100, 12.3, 2.7, 4.3],
  frischkaese: ["Frischkäse", 225, 5.4, 4, 21],
  whey: ["Eiweißpulver", 380, 75, 6, 6, 30, "Messlöffel Eiweißpulver", "Messlöffel Eiweißpulver"],
  kidney: ["Kidneybohnen (Dose, abgetropft)", 95, 7, 13, 0.5],
  linsen: ["Rote Linsen (roh)", 340, 24, 50, 1.5],
  kichererbsen: ["Kichererbsen (Dose, abgetropft)", 120, 7, 15, 2.5],
  mais: ["Mais (Dose, abgetropft)", 80, 2.8, 14, 1.2],
  passata: ["Passierte Tomaten", 33, 1.5, 5.5, 0.2],
  tomatendose: ["Gehackte Tomaten (Dose)", 25, 1.2, 4, 0.2],
  tomatenmark: ["Tomatenmark", 80, 4.5, 14, 0.5, 15, "EL Tomatenmark", "EL Tomatenmark"],
  paprika: ["Paprika", 31, 1, 5, 0.3, 150, "Paprika", "Paprika"],
  zwiebel: ["Zwiebel", 40, 1.2, 8, 0.1, 80, "Zwiebel", "Zwiebeln"],
  knoblauch: ["Knoblauch", 140, 6, 28, 0.5, 4, "Knoblauchzehe", "Knoblauchzehen", "g"],
  brokkoli: ["Brokkoli", 34, 3, 3, 0.4],
  zucchini: ["Zucchini", 20, 1.6, 2, 0.4],
  tomate: ["Tomaten", 18, 0.9, 2.6, 0.2, 80, "Tomate", "Tomaten"],
  kirschtomaten: ["Kirschtomaten", 18, 0.9, 2.6, 0.2],
  gurke: ["Gurke", 15, 0.6, 2, 0.1],
  spinat: ["Blattspinat (TK)", 23, 2.9, 1.4, 0.4],
  karotte: ["Karotten", 36, 0.9, 7, 0.2, 80, "Karotte", "Karotten"],
  erbsen: ["Erbsen (TK)", 80, 5.5, 11, 0.4],
  champignons: ["Champignons", 22, 3, 0.6, 0.3],
  pfannengemuese: ["Pfannengemüse (TK)", 35, 2, 5, 0.3],
  salat: ["Salat", 15, 1.3, 1.5, 0.2],
  banane: ["Banane", 93, 1.1, 21, 0.2, 120, "Banane", "Bananen"],
  apfel: ["Apfel", 54, 0.3, 12, 0.2, 150, "Apfel", "Äpfel"],
  beeren: ["Beeren (TK)", 45, 1, 8, 0.4],
  honig: ["Honig", 305, 0.4, 75, 0, 8, "TL Honig", "TL Honig"],
  erdnussmus: ["Erdnussmus", 600, 25, 14, 49, 15, "EL Erdnussmus", "EL Erdnussmus"],
  oel: ["Öl", 884, 0, 0, 100, 10, "EL Öl", "EL Öl"],
  butter: ["Butter", 740, 0.7, 0.6, 83, 5, "TL Butter", "TL Butter"],
  kokosmilch: ["Kokosmilch", 180, 1.6, 3, 18, 0, "", "", "ml"],
  sojasauce: ["Sojasauce", 55, 8, 5, 0, 15, "EL Sojasauce", "EL Sojasauce"],
  bruehe: ["Gemüsebrühe", 5, 0.3, 0.5, 0.2, 0, "", "", "ml"],
  reiswaffel: ["Reiswaffeln", 385, 8, 80, 3, 8, "Reiswaffel", "Reiswaffeln", "g"],
};

/* Rezepte: m = passende Mahlzeiten, min = Minuten, port = Portionen, die die Mengen ergeben,
   z = Zutaten [id, Gramm für alle Portionen] oder Text (Gewürze), s = Schritte, t = Merkmale (vorbereiten = Meal-Prep, guenstig) */
const REZEPTE = [
  // ---------- Frühstück
  { id: "skyr-bowl", n: "Skyr-Bowl mit Beeren und Haferflocken", ic: "🥣", m: ["fruehstueck", "snack"], min: 5, port: 1, t: ["guenstig"],
    z: [["skyr", 250], ["haferflocken", 40], ["beeren", 100], ["honig", 8]],
    s: ["Beeren in der Mikrowelle 1 Minute antauen oder über Nacht im Kühlschrank auftauen.", "Skyr in eine Schüssel, Haferflocken und Beeren drauf.", "Mit Honig beträufeln."] },
  { id: "overnight-oats", n: "Overnight Oats mit Quark", ic: "🫙", m: ["fruehstueck"], min: 5, port: 1, t: ["vorbereiten", "guenstig"],
    z: [["haferflocken", 60], ["milch", 150], ["magerquark", 150], ["banane", 120], ["erdnussmus", 15], "1 Prise Zimt"],
    s: ["Haferflocken, Milch und Quark in einem Glas mit Deckel verrühren.", "Über Nacht in den Kühlschrank stellen.", "Morgens Banane in Scheiben und Erdnussmus drauf – fertig, auch zum Mitnehmen."] },
  { id: "ruehrei", n: "Rührei mit Vollkornbrot", ic: "🍳", m: ["fruehstueck", "abend"], min: 10, port: 1, t: ["guenstig"],
    z: [["ei", 165], ["milch", 30], ["butter", 5], ["vollkornbrot", 100], ["tomate", 160], "Salz, Pfeffer, Schnittlauch"],
    s: ["Eier mit Milch, Salz und Pfeffer verquirlen.", "Butter in der Pfanne bei mittlerer Hitze schmelzen, Eier rein.", "Langsam mit dem Pfannenwender zusammenschieben, bis sie gerade fest sind.", "Mit Brot und Tomaten essen."] },
  { id: "pancakes", n: "Protein-Pancakes aus Haferflocken", ic: "🥞", m: ["fruehstueck"], min: 15, port: 1, t: [],
    z: [["haferflocken", 50], ["ei", 110], ["magerquark", 100], ["banane", 120], ["oel", 5], ["beeren", 80]],
    s: ["Haferflocken, Eier, Quark und die halbe Banane fein pürieren oder mit der Gabel zerdrücken und verrühren.", "Etwas Öl in die Pfanne, kleine Pancakes 2–3 Minuten pro Seite backen.", "Mit restlicher Banane und Beeren servieren."] },
  { id: "quarkbroetchen", n: "Brötchen mit Kräuterquark und Schinken", ic: "🥖", m: ["fruehstueck", "snack", "abend"], min: 5, port: 1, t: ["guenstig"],
    z: [["broetchen", 120], ["magerquark", 100], ["kochschinken", 60], ["gurke", 80], "Schnittlauch, Salz, Pfeffer"],
    s: ["Quark mit Schnittlauch, Salz und Pfeffer verrühren.", "Brötchen aufschneiden, Quark drauf, Schinken und Gurkenscheiben drauf."] },
  { id: "porridge", n: "Porridge mit Banane und Erdnussmus", ic: "🥣", m: ["fruehstueck"], min: 10, port: 1, t: ["guenstig"],
    z: [["haferflocken", 70], ["milch", 250], ["whey", 30], ["banane", 120], ["erdnussmus", 15]],
    s: ["Haferflocken mit Milch aufkochen und 3–4 Minuten unter Rühren köcheln.", "Vom Herd nehmen und das Eiweißpulver einrühren (ohne Pulver: 150 g Skyr unterrühren).", "Banane und Erdnussmus drauf."] },
  { id: "omelett", n: "Omelett mit Paprika und Käse", ic: "🍳", m: ["fruehstueck", "abend"], min: 10, port: 1, t: [],
    z: [["ei", 165], ["paprika", 100], ["gouda", 30], ["oel", 5], ["vollkornbrot", 50], "Salz, Pfeffer"],
    s: ["Paprika klein würfeln und im Öl 2 Minuten anbraten.", "Verquirlte Eier mit Salz und Pfeffer drübergießen, Deckel drauf, bei kleiner Hitze stocken lassen.", "Käse drüberstreuen, zusammenklappen, mit Brot essen."] },
  { id: "kaiserschmarrn", n: "Protein-Kaiserschmarrn mit Apfel", ic: "🍎", m: ["fruehstueck", "abend"], min: 20, port: 1, t: [],
    z: [["ei", 110], ["magerquark", 150], ["mehl", 50], ["milch", 100], ["butter", 5], ["apfel", 150], "1 Prise Salz, etwas Zimt"],
    s: ["Eier, Quark, Mehl, Milch und Salz zu einem glatten Teig rühren.", "Butter in der Pfanne erhitzen, Teig rein, bei mittlerer Hitze stocken lassen.", "Wenden, mit zwei Gabeln in Stücke reißen und kurz weiterbraten.", "Apfel klein schneiden, kurz mitbraten, mit Zimt bestreuen."] },
  // ---------- Mittag und Abend
  { id: "haehnchen-reis", n: "Hähnchen-Reis-Pfanne mit Paprika", ic: "🍗", m: ["mittag", "abend"], min: 25, port: 2, t: ["vorbereiten"],
    z: [["haehnchen", 300], ["reis", 150], ["paprika", 300], ["zwiebel", 80], ["oel", 10], ["sojasauce", 30], "Paprikapulver, Salz, Pfeffer"],
    s: ["Reis nach Packung kochen.", "Hähnchen in Streifen schneiden, mit Paprikapulver würzen und im Öl 5–6 Minuten scharf anbraten.", "Zwiebel und Paprika in Streifen dazu, 4 Minuten mitbraten.", "Reis und Sojasauce untermischen. Die zweite Portion hält 3 Tage im Kühlschrank."] },
  { id: "chili", n: "Chili con Carne", ic: "🌶️", m: ["mittag", "abend"], min: 40, port: 4, t: ["vorbereiten", "guenstig"],
    z: [["rinderhack", 500], ["kidney", 500], ["mais", 280], ["tomatendose", 800], ["zwiebel", 160], ["paprika", 150], ["tomatenmark", 30], ["oel", 10], ["reis", 250], "Chili, Kreuzkümmel, Paprikapulver, Salz"],
    s: ["Zwiebeln würfeln und im Öl glasig braten, Hack dazu und krümelig braten.", "Tomatenmark kurz mitrösten, Gewürze dazu.", "Tomaten, Paprikawürfel, Bohnen und Mais dazu, 20 Minuten köcheln.", "Reis kochen. Reste in Boxen – hält 3 Tage im Kühlschrank oder lässt sich einfrieren."] },
  { id: "bolognese", n: "Spaghetti Bolognese", ic: "🍝", m: ["mittag", "abend"], min: 30, port: 2, t: ["guenstig"],
    z: [["nudeln", 200], ["rinderhack", 250], ["passata", 400], ["zwiebel", 80], ["karotte", 80], ["tomatenmark", 20], ["oel", 5], ["parmesan", 20], "Oregano, Salz, Pfeffer"],
    s: ["Zwiebel und Karotte fein würfeln, im Öl anbraten, Hack dazu und krümelig braten.", "Tomatenmark kurz mitrösten, passierte Tomaten dazu, 15 Minuten köcheln, würzen.", "Nudeln kochen, mit der Soße und Parmesan servieren."] },
  { id: "lachs", n: "Lachs mit Ofenkartoffeln und Brokkoli", ic: "🐟", m: ["mittag", "abend"], min: 35, port: 1, t: [],
    z: [["lachs", 125], ["kartoffeln", 300], ["brokkoli", 200], ["oel", 5], "Zitrone, Salz, Pfeffer"],
    s: ["Ofen auf 200 °C. Kartoffeln vierteln, mit Öl und Salz aufs Blech, 25 Minuten backen.", "Lachs salzen und für die letzten 12 Minuten mit aufs Blech legen.", "Brokkoli 5 Minuten in Salzwasser kochen. Mit Zitrone servieren."] },
  { id: "putengeschnetzeltes", n: "Putengeschnetzeltes mit Champignons und Reis", ic: "🍄", m: ["mittag", "abend"], min: 25, port: 2, t: ["vorbereiten"],
    z: [["pute", 300], ["champignons", 250], ["zwiebel", 80], ["milch", 200], ["frischkaese", 50], ["reis", 150], ["oel", 10], "Salz, Pfeffer, Petersilie"],
    s: ["Reis kochen.", "Pute in Streifen im Öl anbraten, rausnehmen.", "Zwiebel und Pilze in der Pfanne braten, Milch und Frischkäse dazu, glatt rühren und 3 Minuten köcheln.", "Fleisch zurück in die Soße, würzen, mit Reis servieren."] },
  { id: "linsencurry", n: "Rotes Linsen-Curry", ic: "🍛", m: ["mittag", "abend"], min: 30, port: 3, t: ["vorbereiten", "guenstig"],
    z: [["linsen", 250], ["kokosmilch", 200], ["tomatendose", 400], ["zwiebel", 80], ["knoblauch", 8], ["spinat", 300], ["reis", 180], "Currypulver, Kreuzkümmel, Salz"],
    s: ["Zwiebel und Knoblauch würfeln, mit Curry in etwas Wasser andünsten.", "Linsen, Tomaten, Kokosmilch und 300 ml Wasser dazu, 15 Minuten köcheln.", "Spinat unterrühren, bis er zusammenfällt. Salzen.", "Mit Reis servieren – hält 4 Tage im Kühlschrank."] },
  { id: "ofenkartoffel", n: "Ofenkartoffeln mit Kräuterquark", ic: "🥔", m: ["mittag", "abend"], min: 40, port: 1, t: ["guenstig"],
    z: [["kartoffeln", 400], ["magerquark", 250], ["milch", 30], ["oel", 5], ["gurke", 100], "Schnittlauch, Knoblauch, Salz"],
    s: ["Ofen auf 200 °C. Kartoffeln halbieren, mit Öl und Salz 30–35 Minuten backen.", "Quark mit Milch glatt rühren, Kräuter, Knoblauch und Salz dazu.", "Gurke in Scheiben dazu essen."] },
  { id: "nudelsalat", n: "Nudelsalat mit Thunfisch", ic: "🥗", m: ["mittag", "abend"], min: 20, port: 2, t: ["vorbereiten", "guenstig"],
    z: [["nudeln", 160], ["thunfisch", 150], ["mais", 140], ["joghurt", 150], ["gurke", 150], ["paprika", 150], "Senf, Salz, Pfeffer, Schnittlauch"],
    s: ["Nudeln kochen und kalt abspülen.", "Gurke und Paprika würfeln.", "Joghurt mit Senf, Salz und Pfeffer verrühren, alles mischen. Ideal für die Brotzeitbox."] },
  { id: "wraps", n: "Hähnchen-Wraps", ic: "🌯", m: ["mittag", "abend"], min: 20, port: 1, t: ["vorbereiten"],
    z: [["wrap", 124], ["haehnchen", 150], ["salat", 30], ["tomate", 80], ["joghurt", 50], ["mais", 40], ["oel", 5], "Paprikapulver, Salz"],
    s: ["Hähnchen in Streifen schneiden, würzen und im Öl durchbraten.", "Wraps kurz in der trockenen Pfanne erwärmen.", "Joghurt draufstreichen, Salat, Tomate, Mais und Hähnchen drauf, einrollen."] },
  { id: "bauernfruehstueck", n: "Bauernfrühstück", ic: "🥔", m: ["mittag", "abend"], min: 25, port: 1, t: ["guenstig"],
    z: [["kartoffeln", 300], ["ei", 165], ["kochschinken", 60], ["zwiebel", 40], ["oel", 10], "Schnittlauch, Salz, Pfeffer"],
    s: ["Kartoffeln kochen (oder Reste vom Vortag nehmen), in Scheiben schneiden.", "Im Öl goldbraun braten, Zwiebel und Schinkenwürfel dazu.", "Verquirlte Eier drübergießen und stocken lassen. Mit Schnittlauch bestreuen."] },
  { id: "gnocchi", n: "Gnocchi-Pfanne mit Tomaten und Mozzarella", ic: "🍅", m: ["mittag", "abend"], min: 15, port: 1, t: [],
    z: [["gnocchi", 250], ["kirschtomaten", 160], ["mozzarella", 125], ["spinat", 100], ["oel", 5], "Basilikum, Salz, Pfeffer"],
    s: ["Gnocchi im Öl 5 Minuten goldbraun braten.", "Halbierte Tomaten und Spinat dazu, 3 Minuten mitbraten.", "Mozzarella in Stücken drauf, Deckel drauf, bis er schmilzt."] },
  { id: "couscous-salat", n: "Couscous-Salat mit Kichererbsen und Feta", ic: "🥙", m: ["mittag", "abend"], min: 15, port: 2, t: ["vorbereiten"],
    z: [["couscous", 150], ["kichererbsen", 240], ["feta", 100], ["gurke", 200], ["tomate", 240], ["oel", 15], "Zitrone, Petersilie, Salz"],
    s: ["Couscous mit 200 ml kochendem Wasser übergießen, 5 Minuten quellen lassen, auflockern.", "Gurke und Tomaten würfeln, Kichererbsen abspülen.", "Alles mit Öl, Zitrone und Salz mischen, Feta drüberbröseln. Geht ohne Herd, nur mit Wasserkocher."] },
  { id: "haehnchen-curry", n: "Hähnchen-Curry mit Reis", ic: "🍛", m: ["mittag", "abend"], min: 30, port: 2, t: ["vorbereiten"],
    z: [["haehnchen", 300], ["kokosmilch", 150], ["paprika", 150], ["erbsen", 100], ["zwiebel", 80], ["reis", 150], ["oel", 5], "Currypaste oder Currypulver, Salz"],
    s: ["Reis kochen.", "Hähnchen würfeln, im Öl anbraten, Zwiebel und Curry dazu.", "Kokosmilch, Paprika und Erbsen dazu, 8 Minuten köcheln.", "Mit Reis servieren."] },
  { id: "burrito-bowl", n: "Burrito-Bowl mit Hack und Bohnen", ic: "🌮", m: ["mittag", "abend"], min: 25, port: 2, t: ["vorbereiten"],
    z: [["rinderhack", 250], ["reis", 150], ["kidney", 250], ["mais", 140], ["tomate", 160], ["joghurt", 100], ["gouda", 30], "Taco-Gewürz oder Paprika und Kreuzkümmel, Limette"],
    s: ["Reis kochen.", "Hack krümelig braten, würzen, Bohnen dazu und warm werden lassen.", "Reis in Schüsseln, Hack-Bohnen, Mais, Tomatenwürfel, Joghurt und Käse drauf."] },
  { id: "schweinefilet", n: "Schweinefilet mit Bratkartoffeln und Gurkensalat", ic: "🥩", m: ["mittag", "abend"], min: 30, port: 1, t: [],
    z: [["schweinefilet", 180], ["kartoffeln", 300], ["zwiebel", 40], ["oel", 10], ["gurke", 150], ["joghurt", 50], "Salz, Pfeffer, Dill"],
    s: ["Gekochte Kartoffeln (gern vom Vortag) in Scheiben mit Zwiebel in der Hälfte des Öls knusprig braten.", "Filet in Medaillons schneiden, salzen, im restlichen Öl 3 Minuten pro Seite braten.", "Gurke hobeln, mit Joghurt, Dill und Salz mischen."] },
  { id: "gebratener-reis", n: "Gebratener Reis mit Ei und Gemüse", ic: "🍚", m: ["mittag", "abend"], min: 15, port: 1, t: ["guenstig"],
    z: [["reis", 80], ["ei", 165], ["pfannengemuese", 200], ["sojasauce", 15], ["oel", 10]],
    s: ["Am besten Reis vom Vortag nehmen (sonst kochen und abkühlen lassen).", "Gemüse im Öl 4 Minuten braten, an den Rand schieben.", "Eier in die Mitte, verrühren und stocken lassen.", "Reis und Sojasauce dazu, alles 3 Minuten scharf braten."] },
  { id: "feta-nudeln", n: "Ofen-Feta-Nudeln", ic: "🧀", m: ["mittag", "abend"], min: 30, port: 2, t: [],
    z: [["nudeln", 200], ["feta", 200], ["kirschtomaten", 500], ["oel", 10], ["knoblauch", 8], "Basilikum, Pfeffer"],
    s: ["Ofen auf 200 °C. Tomaten in eine Auflaufform, Feta in die Mitte, Öl und Knoblauch drüber.", "25 Minuten backen.", "Nudeln kochen. Feta und Tomaten zerdrücken, mit den Nudeln mischen."] },
  { id: "fischstaebchen", n: "Fischstäbchen mit Kartoffelpüree und Erbsen", ic: "🐠", m: ["mittag", "abend"], min: 25, port: 1, t: ["guenstig"],
    z: [["fischstaebchen", 180], ["kartoffeln", 300], ["milch", 80], ["butter", 5], ["erbsen", 150], "Salz, Muskat"],
    s: ["Kartoffeln schälen, 20 Minuten kochen.", "Fischstäbchen im Ofen oder in der Pfanne nach Packung backen.", "Kartoffeln mit warmer Milch und Butter stampfen, salzen. Erbsen 3 Minuten kochen."] },
  { id: "gyros", n: "Hähnchen-Gyros mit Skyr-Tzatziki und Reis", ic: "🥙", m: ["mittag", "abend"], min: 25, port: 2, t: ["vorbereiten"],
    z: [["haehnchen", 300], ["zwiebel", 80], ["oel", 10], ["skyr", 150], ["gurke", 100], ["knoblauch", 4], ["reis", 150], ["tomate", 160], "Gyros-Gewürz, Salz"],
    s: ["Reis kochen.", "Hähnchen in dünne Streifen, mit Gyros-Gewürz im Öl scharf anbraten, Zwiebelringe dazu.", "Gurke raspeln, ausdrücken, mit Skyr, Knoblauch und Salz verrühren.", "Mit Reis und Tomaten servieren."] },
  { id: "shakshuka", n: "Shakshuka (Eier in Tomatensoße)", ic: "🍳", m: ["fruehstueck", "mittag", "abend"], min: 25, port: 1, t: ["guenstig"],
    z: [["ei", 165], ["tomatendose", 400], ["paprika", 150], ["zwiebel", 80], ["feta", 40], ["oel", 5], ["vollkornbrot", 100], "Kreuzkümmel, Paprikapulver, Salz"],
    s: ["Zwiebel und Paprika würfeln, im Öl weich braten, Gewürze dazu.", "Tomaten dazu, 10 Minuten einköcheln lassen.", "Drei Mulden machen, Eier hineinschlagen, Deckel drauf, 6–8 Minuten stocken lassen.", "Feta drüberbröseln, mit Brot essen."] },
  { id: "linsensuppe", n: "Linsensuppe mit Wiener", ic: "🍲", m: ["mittag", "abend"], min: 35, port: 3, t: ["vorbereiten", "guenstig"],
    z: [["linsen", 250], ["kartoffeln", 300], ["karotte", 160], ["zwiebel", 80], ["bruehe", 1000], ["wiener", 150], ["oel", 10], "Essig, Majoran, Salz, Pfeffer"],
    s: ["Zwiebel, Karotten und Kartoffeln würfeln, im Öl anschwitzen.", "Linsen und Brühe dazu, 20 Minuten köcheln.", "Wiener in Scheiben dazu und warm werden lassen, mit Essig, Majoran, Salz und Pfeffer abschmecken."] },
  { id: "blech", n: "Hähnchen und Gemüse vom Blech", ic: "🥕", m: ["mittag", "abend"], min: 40, port: 2, t: ["vorbereiten"],
    z: [["haehnchen", 300], ["kartoffeln", 500], ["karotte", 240], ["zucchini", 200], ["paprika", 150], ["oel", 20], "Rosmarin, Paprikapulver, Salz"],
    s: ["Ofen auf 200 °C. Kartoffeln und Karotten klein schneiden, mit der Hälfte des Öls und Gewürzen aufs Blech, 15 Minuten backen.", "Hähnchen, Zucchini und Paprika in Stücken mit dem restlichen Öl dazu.", "Weitere 20 Minuten backen, bis das Hähnchen durch ist."] },
  // ---------- Snacks
  { id: "quark-beeren", n: "Magerquark mit Beeren", ic: "🫐", m: ["snack", "fruehstueck"], min: 2, port: 1, t: ["guenstig"],
    z: [["magerquark", 250], ["beeren", 100], ["honig", 8]],
    s: ["Quark mit einem Schluck Wasser oder Milch cremig rühren.", "Beeren und Honig drauf."] },
  { id: "huettenkaese-brot", n: "Hüttenkäse-Brot mit Gurke", ic: "🍞", m: ["snack", "fruehstueck", "abend"], min: 3, port: 1, t: ["guenstig"],
    z: [["vollkornbrot", 100], ["huettenkaese", 150], ["gurke", 80], "Salz, Pfeffer"],
    s: ["Brot mit Hüttenkäse bestreichen, Gurkenscheiben drauf, salzen und pfeffern."] },
  { id: "shake", n: "Eiweiß-Shake mit Banane", ic: "🥤", m: ["snack", "fruehstueck"], min: 2, port: 1, t: [],
    z: [["milch", 300], ["whey", 30], ["banane", 120], ["haferflocken", 20]],
    s: ["Alles in den Mixer oder Shaker, durchmixen. Gut nach dem Training."] },
  { id: "thunfisch-brot", n: "Thunfisch-Brot", ic: "🥪", m: ["snack", "abend"], min: 5, port: 1, t: ["guenstig"],
    z: [["vollkornbrot", 100], ["thunfisch", 75], ["joghurt", 30], ["tomate", 80], "Zwiebel, Pfeffer"],
    s: ["Thunfisch mit Joghurt, Pfeffer und etwas Zwiebel verrühren.", "Aufs Brot streichen, Tomatenscheiben drauf."] },
  { id: "eier-gemuese", n: "Zwei Eier mit Gemüsesticks", ic: "🥚", m: ["snack"], min: 10, port: 1, t: ["guenstig", "vorbereiten"],
    z: [["ei", 110], ["paprika", 100], ["karotte", 80], "Salz"],
    s: ["Eier 9 Minuten kochen, abschrecken.", "Paprika und Karotte in Sticks schneiden. Lässt sich gut für mehrere Tage vorkochen."] },
  { id: "reiswaffeln", n: "Reiswaffeln mit Frischkäse und Pute", ic: "🍘", m: ["snack"], min: 3, port: 1, t: [],
    z: [["reiswaffel", 24], ["frischkaese", 30], ["putenaufschnitt", 60], ["gurke", 50]],
    s: ["Reiswaffeln mit Frischkäse bestreichen, Pute und Gurkenscheiben drauf."] },
  { id: "skyr-apfel", n: "Skyr mit Apfel und Erdnussmus", ic: "🍏", m: ["snack", "fruehstueck"], min: 3, port: 1, t: [],
    z: [["skyr", 200], ["apfel", 150], ["erdnussmus", 15], "Zimt"],
    s: ["Apfel in Würfel schneiden.", "Auf den Skyr, Erdnussmus und Zimt drauf."] },
];

const MAHLZEIT_ANTEIL = { fruehstueck: .25, mittag: .35, snack: .1, abend: .3 };
const MAHLZEIT_REIHE = ["fruehstueck", "mittag", "snack", "abend"];
const MAHLZEIT_STANDARD = { fruehstueck: { kcal: 500, eiweiss: 30, kh: 60, fett: 15 }, mittag: { kcal: 700, eiweiss: 40, kh: 80, fett: 22 },
  abend: { kcal: 650, eiweiss: 40, kh: 70, fett: 20 }, snack: { kcal: 250, eiweiss: 20, kh: 25, fett: 8 } };
const FILTER = [["schnell", "⚡ Schnell"], ["vegetarisch", "🥕 Veggie"], ["vorbereiten", "📦 Meal-Prep"], ["guenstig", "💶 Günstig"]];
const FELDER = ["kcal", "eiweiss", "kh", "fett"];
const MAHLZEIT_FUER = { fruehstueck: "dein Frühstück", mittag: "dein Mittagessen", abend: "dein Abendessen", snack: "einen Snack" };

// Nährwerte eines Rezepts pro Portion (aus den Zutaten)
function rezeptWerte(r) {
  if (r._w) return r._w;
  const w = { kcal: 0, eiweiss: 0, kh: 0, fett: 0 };
  for (const z of r.z) {
    if (typeof z === "string") continue;
    if (z.w) { FELDER.forEach((f, i) => w[f] += z.w[i]); continue; }                 // KI-Rezept: Werte je Zutat
    const d = ZUTATEN[z[0]]; if (!d) continue;
    FELDER.forEach((f, i) => w[f] += d[i + 1] * z[1] / 100);
  }
  for (const f of FELDER) w[f] /= r.port || 1;
  return (r._w = w);
}
const istVegetarisch = r => r.veg ?? !r.z.some(z => typeof z !== "string" && !z.w && /\bf\b/.test(ZUTATEN[z[0]]?.[8] || ""));
const hatMerkmal = (r, m) => m === "schnell" ? r.min > 0 && r.min <= 15 : m === "vegetarisch" ? istVegetarisch(r) : (r.t || []).includes(m);

/* ---------- Große Sammlung: über 6.000 Rezepte aus dem Koch-Wiki und dem Wikibooks-Kochbuch (CC BY-SA).
   Nur die Übersicht wird geladen (Name, Nährwerte pro Portion, Merkmale); Zutaten und Schritte erst beim Öffnen. */
const SAMMLUNG_V = "2026.12.16b";
let SAMMLUNG = [], sammlungKopf = null, sammlungLaedt = null, sammlungFehler = false;
const MASKE = [["fruehstueck", 1], ["mittag", 2], ["snack", 4], ["abend", 8]];
function sammlungLaden() {
  if (sammlungLaedt || SAMMLUNG.length) return sammlungLaedt;
  sammlungFehler = false;
  sammlungLaedt = fetch(`rezepte/index.json?v=${SAMMLUNG_V}`).then(a => { if (!a.ok) throw new Error(a.status); return a.json(); }).then(j => {
    sammlungKopf = j;
    SAMMLUNG = j.r.map((x, i) => ({ id: "s" + i, nr: i, n: x[0], ic: x[1], m: MASKE.filter(([, b]) => x[2] & b).map(([k]) => k), min: x[3], port: x[4],
      _w: { kcal: x[5], eiweiss: x[6], kh: x[7], fett: x[8] }, veg: !!(x[9] & 1), suess: !!(x[9] & 2), beilage: !!(x[9] & 4),
      t: [x[9] & 16 ? "guenstig" : "", x[9] & 32 ? "vorbereiten" : ""].filter(Boolean), zt: x[10], bild: x[11] ?? -1, bildArt: x[12] || "", gross: true }));
    rangSpeicher.clear(); zeichne();
  }).catch(() => { sammlungLaedt = null; sammlungFehler = true; zeichne(); });
  return sammlungLaedt;
}
// Details (Zutaten, Schritte) blockweise je 100 Rezepte
const BLOECKE = new Map();
function detailLaden(r) {
  const b = Math.floor(r.nr / 100);
  if (!BLOECKE.has(b)) BLOECKE.set(b, fetch(`rezepte/t${b}.json?v=${SAMMLUNG_V}`).then(a => { if (!a.ok) throw new Error(a.status); return a.json(); })
    .catch(e => { BLOECKE.delete(b); throw e; }));
  return BLOECKE.get(b).then(j => { const d = j[String(r.nr)]; r.detail = { q: d[0], qt: d[1], z: d[2], s: d[3], hw: d[4] }; return r; });
}
// Bilder: Fotos aus dem Koch-Wiki (eigenes Foto, Beispielbild eines ähnlichen Gerichts oder Foto der Hauptzutat)
function bildVon(r) {
  const k = sammlungKopf; if (!k) return null;
  let i = r.gross ? r.bild : (k.eigene?.[r.id]?.[0] ?? -1), art = r.gross ? r.bildArt : (k.eigene?.[r.id]?.[1] || "");
  if (i == null || i < 0 || !k.bilder?.[i]) return null;
  const pfad = k.bilder[i], src = /^https?:/.test(pfad) ? pfad : (k.bildbasis || "https://www.kochwiki.org/images/") + pfad;
  const teile = src.split("/images/")[1]?.split("/") || [], datei = teile[0] === "thumb" ? teile[3] : teile[2];
  const seite = datei ? "https://www.kochwiki.org/wiki/Datei:" + datei : "https://www.kochwiki.org";
  const text = art.startsWith("B:") ? `Beispielbild: „${art.slice(2)}“` : art.startsWith("Z:") ? `Bild der Hauptzutat (${art.slice(2)})` : "";
  return { src, seite, text };
}
const normSuche = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");

// Was heute noch übrig ist, und wie viel davon auf diese Mahlzeit fällt
function restHeute() {
  const z = zieleJetzt(), w = tagesWerte(heuteIso()), rest = {};
  for (const f of FELDER) rest[f] = z[f] ? Math.max(0, z[f] - w[f]) : null;
  return { ziel: z, heute: w, rest };
}
function mahlzeitZiel(m) {
  const { ziel, heute, rest } = restHeute();
  if (!ziel.kcal) return { ...MAHLZEIT_STANDARD[m], ohneZiel: true };
  const jetzt = MAHLZEIT_REIHE.indexOf(mahlzeitJetzt());
  // Mahlzeiten ab jetzt, in denen noch nichts eingetragen ist, teilen sich den Rest (die gewählte zählt immer mit)
  const offen = MAHLZEIT_REIHE.filter((k, i) => k === m || (i >= jetzt && !heute.liste.some(x => (x.mahlzeit || "snack") === k && !istWasser(x))));
  const anteil = MAHLZEIT_ANTEIL[m] / offen.reduce((s, k) => s + MAHLZEIT_ANTEIL[k], 0);
  const t = {};
  for (const f of FELDER) t[f] = rest[f] == null ? MAHLZEIT_STANDARD[m][f] : rest[f] * anteil;
  t.wenig = rest.kcal < 150;
  return t;
}

// Wie gut passt ein Rezept? Beste Portionsgröße (½ bis 1½) suchen, Eiweiß zählt am meisten, zu viel Fett/Kohlenhydrate kostet Punkte
function bewerte(r, t, rest = restHeute().rest) {
  const w = rezeptWerte(r);
  let best = null;
  for (let f = .5; f <= 1.501; f += .25) {                 // mehr als 1½ Portionen auf einmal schlägt die App nicht vor
    const k = w.kcal * f;
    let kosten = Math.abs(k - t.kcal) / Math.max(t.kcal, 150) + Math.abs(f - 1) * .15;
    if (t.eiweiss > 5) kosten += Math.max(0, t.eiweiss - w.eiweiss * f) / t.eiweiss * 1.2 + Math.max(0, w.eiweiss * f - t.eiweiss * 1.6) / t.eiweiss * .4;
    if (rest.fett != null) kosten += Math.max(0, w.fett * f - Math.max(rest.fett, t.fett) - 5) / Math.max(rest.fett + 20, 30) * .8;
    if (rest.kh != null) kosten += Math.max(0, w.kh * f - Math.max(rest.kh, t.kh) - 10) / Math.max(rest.kh + 40, 60) * .5;
    if (!best || kosten < best.kosten) best = { f, kosten };
  }
  return { r, f: best.f, kosten: best.kosten - (r.gross ? 0 : .06) };      // eigene App-Rezepte leicht bevorzugt (Mengen geprüft)
}
const rangSpeicher = new Map();
function rangliste(m, filter = []) {
  const t = mahlzeitZiel(m), rest = restHeute().rest, schluessel = [m, filter.join(), JSON.stringify(t), JSON.stringify(rest), SAMMLUNG.length].join("|");
  if (rangSpeicher.has(schluessel)) return rangSpeicher.get(schluessel);
  const pool = REZEPTE.concat(SAMMLUNG.filter(r => !r.beilage && (!r.suess || m === "snack" || m === "fruehstueck") && r._w.kcal <= 1300 && r._w.eiweiss <= 95));
  const liste = pool.filter(r => r.m.includes(m) && filter.every(x => hatMerkmal(r, x))).map(r => bewerte(r, t, rest)).sort((a, b) => a.kosten - b.kosten);
  if (rangSpeicher.size > 30) rangSpeicher.clear();
  rangSpeicher.set(schluessel, liste);
  return liste;
}
// Suche über Namen und Hauptzutaten; Treffer in der gewählten Mahlzeit zuerst, nach Passung
function suche(text, m, filter = []) {
  const woerter = normSuche(text).split(/[\s,]+/).filter(w => w.length >= 2);
  if (!woerter.length) return [];
  const t = mahlzeitZiel(m), rest = restHeute().rest;
  return REZEPTE.concat(SAMMLUNG).filter(r => { const h = normSuche(r.n + " " + (r.zt || r.z.filter(z => typeof z !== "string").map(z => z.w ? z.name : ZUTATEN[z[0]]?.[0] || "").join(" ")));
      return woerter.every(w => h.includes(w)) && filter.every(x => hatMerkmal(r, x)); })
    .map(r => { const x = bewerte(r, t, rest); if (!r.m.includes(m)) x.kosten += 5; return x; }).sort((a, b) => a.kosten - b.kosten);
}

/* ---------- Anzeige */
let rzMahlzeit = null, rzFilter = laden("lz_rezeptfilter", []), rzVersatz = 0, rzSuche = "", rzAnzahl = 8;
const anteilText = f => ({ .5: "½ Portion", .75: "¾ Portion", 1: "1 Portion", 1.25: "1¼ Portionen", 1.5: "1½ Portionen", 1.75: "1¾ Portionen", 2: "2 Portionen" })[f] || `${zahlDe(f)} Portionen`;
const werteText = (w, f = 1) => `${tausender(w.kcal * f)} kcal · ${Math.round(w.eiweiss * f)} g Eiweiß`;
function rezeptKarte(x, gross) {
  const w = rezeptWerte(x.r), t = [x.r.min ? `⏱ ${x.r.min >= 120 ? zahlDe(Math.round(x.r.min / 30) / 2) + " Std." : x.r.min + " Min."}` : "", istVegetarisch(x.r) ? "🥕" : "", (x.r.t || []).includes("vorbereiten") ? "📦" : "", x.r.suess ? "süß" : ""].filter(Boolean).join(" ");
  const b = bildVon(x.r);
  return `<button class="rezeptkarte${gross ? " gross" : ""}" data-rezept="${x.r.id}" data-f="${x.f}"><span class="ic${b ? " foto" : ""}" aria-hidden="true">${x.r.ic}${b ? `<img src="${esc(b.src)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ""}</span>
    <span class="t"><b>${esc(x.r.n)}</b><small>${t}${x.f !== 1 ? ` · ${anteilText(x.f)}` : ""}</small>
    <span class="werte">${tausender(w.kcal * x.f)} kcal <i>E ${Math.round(w.eiweiss * x.f)}</i> <i>K ${Math.round(w.kh * x.f)}</i> <i>F ${Math.round(w.fett * x.f)}</i></span></span><span class="pf" aria-hidden="true">›</span></button>`;
}
function rezeptKlicks(box) {
  box.querySelectorAll("[data-rezept]").forEach(b => b.onclick = () => rezeptOeffnen(rezeptMitId(b.dataset.rezept), +b.dataset.f));
}
const rezeptNachName = n => REZEPTE.find(r => r.n === n) || SAMMLUNG.find(r => r.n === n);
const rezeptMitId = id => id.startsWith("s") ? SAMMLUNG[+id.slice(1)] : REZEPTE.find(r => r.id === id);
function restBalken(heute, ziel, dazu = null) {
  return [["kcal", "kcal", "var(--band)"], ["eiweiss", "Eiweiß", "#e8604a"], ["kh", "Kohlenhydr.", "#86b9dc"], ["fett", "Fett", "#9fd39a"]].map(([f, n, c]) => {
    const z = ziel[f], v = heute[f], d = dazu ? dazu[f] : 0;
    if (!z) return "";
    const danach = v + d, a = Math.min(100, v / z * 100), b = Math.max(0, Math.min(100 - a, d / z * 100));
    const text = dazu ? `${tausender(danach)} / ${tausender(z)}${f === "kcal" ? "" : " g"}` : v <= z ? `noch ${tausender(z - v)}${f === "kcal" ? "" : " g"}` : `${tausender(v - z)}${f === "kcal" ? "" : " g"} drüber`;
    return `<div class="restzeile"><span class="n">${n}</span><i class="spur"><b style="width:${a}%;background:${c}"></b><b class="dazu" style="width:${b}%;background:${c}"></b></i><span class="w${danach > z * 1.1 ? " drueber" : ""}">${text}</span></div>`;
  }).join("");
}
RENDER.push(function zeichneRezepte() {
  if (!$("#rz-top")) return;
  const m = rzMahlzeit || mahlzeitJetzt(), { ziel, heute } = restHeute(), t = mahlzeitZiel(m);
  // Kopf: was heute noch übrig ist
  $("#rest-karte").innerHTML = ziel.kcal ? `<p class="block-titel" style="margin:0 0 6px">Heute noch übrig</p>${restBalken(heute, ziel)}`
    : `<p style="margin:0">Mit einem Kalorien- und Eiweißziel passen die Vorschläge genau zu dir. Ohne Ziel nimmt die App übliche Portionen.</p><button class="textknopf" id="rz-ziel">Ziel setzen</button>`;
  $("#rz-ziel")?.addEventListener("click", () => { $("#btn-einst").click(); einstSeite("essen"); });
  $("#rz-mahlzeit").innerHTML = MAHLZEITEN.map(([k, n]) => `<button data-rz-m="${k}" aria-pressed="${k === m}">${n.replace("essen", "")}</button>`).join("");
  $("#rz-filter").innerHTML = FILTER.map(([k, n]) => `<button data-rz-f="${k}" aria-pressed="${rzFilter.includes(k)}">${n}</button>`).join("");
  $$("[data-rz-m]").forEach(b => b.onclick = () => { rzMahlzeit = b.dataset.rzM; rzVersatz = 0; rzAnzahl = 8; zeichne(); });
  $$("[data-rz-f]").forEach(b => b.onclick = () => { const k = b.dataset.rzF; rzFilter = rzFilter.includes(k) ? rzFilter.filter(x => x !== k) : [...rzFilter, k]; merken("lz_rezeptfilter", rzFilter); rzVersatz = 0; rzAnzahl = 8; zeichne(); });

  if (!SAMMLUNG.length && !sammlungLaedt && !sammlungFehler) sammlungLaden();
  const liste = rangliste(m, rzFilter);
  $("#rz-sammlung").innerHTML = SAMMLUNG.length ? `${tausender(REZEPTE.length + SAMMLUNG.length)} Rezepte: ${REZEPTE.length} aus der App und ${tausender(SAMMLUNG.length)} aus dem <a href="https://www.kochwiki.org" target="_blank" rel="noopener">Koch-Wiki</a> und dem <a href="https://de.wikibooks.org/wiki/Kochbuch" target="_blank" rel="noopener">Wikibooks-Kochbuch</a> (Lizenz CC BY-SA). Nährwerte rechnet die App aus den Zutaten – Richtwerte.`
    : sammlungFehler ? `Die große Rezeptsammlung ließ sich nicht laden (kein Internet?). <button class="textknopf" id="rz-nochmal">Nochmal</button>` : `<span class="lade"></span> Lade über 6.000 weitere Rezepte …`;
  $("#rz-nochmal")?.addEventListener("click", () => { sammlungLaden(); zeichne(); });
  $("#rz-ziel-text").textContent = t.ohneZiel ? "Ohne Ziel: übliche Portionen." : t.wenig ? "Dein Rest ist fast aufgebraucht – höchstens etwas Kleines." :
    `Für ${MAHLZEIT_FUER[m]} sind etwa ${tausender(t.kcal)} kcal und ${Math.round(t.eiweiss)} g Eiweiß drin.${t.kcal > 1100 ? " Das ist viel für eine Mahlzeit – nimm noch einen Snack dazu." : ""}`;
  const n = Math.min(3, liste.length), start = liste.length > n ? rzVersatz % liste.length : 0;
  const top = Array.from({ length: n }, (_, i) => liste[(start + i) % liste.length]);
  $("#rz-top").innerHTML = top.length ? top.map(x => rezeptKarte(x, true)).join("") : `<p class="leise">Kein Rezept passt zu diesen Filtern.</p>`;
  $("#rz-andere").hidden = liste.length <= 3;
  // Suche oder weitere Vorschläge
  const treffer = rzSuche ? suche(rzSuche, m, rzFilter) : liste.filter(x => !top.includes(x));
  $("#rz-top-block").hidden = !!rzSuche;
  $("#rz-liste-titel").textContent = rzSuche ? (treffer.length ? `${tausender(treffer.length)} Treffer für „${rzSuche}“` : `Nichts gefunden für „${rzSuche}“`) : `Weitere Vorschläge (${tausender(treffer.length)})`;
  $("#rz-liste").innerHTML = treffer.slice(0, rzAnzahl).map(x => rezeptKarte(x, false)).join("");
  $("#rz-mehr-liste").hidden = treffer.length <= rzAnzahl;
  rezeptKlicks($("#rz-top")); rezeptKlicks($("#rz-liste"));

  // Idee auf der Heute-Seite
  const idee = mahlzeitZiel(mahlzeitJetzt()).wenig ? null : rangliste(mahlzeitJetzt(), rzFilter)[0];
  $("#block-rezeptidee").hidden = !idee || geraet.rezeptIdee === false;
  if (idee) { $("#rz-idee").innerHTML = rezeptKarte(idee, true); rezeptKlicks($("#rz-idee")); }
});
$("#rz-andere").onclick = () => { rzVersatz += 3; zeichne(); };
$("#rz-mehr-liste").onclick = () => { rzAnzahl += 20; zeichne(); };
let rzSucheZeit = 0;
$("#rz-suche").addEventListener("input", e => { clearTimeout(rzSucheZeit); rzSucheZeit = setTimeout(() => { rzSuche = e.target.value.trim(); rzAnzahl = 8; zeichne(); }, 250); });
// Sammlung früh im Hintergrund laden, damit Startseite und Essen-Seite gleich alle Rezepte nutzen
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => sammlungLaden());
$("#rz-mehr").onclick = () => { unterZeigen("p-essen", "rezepte"); window.scrollTo(0, 0); };

/* ---------- Rezept-Fenster */
let rzOffen = null, rzF = 1, rzPers = 1;
function mengeText(z, faktor) {
  if (typeof z === "string") return esc(z);
  if (z.w) return `${esc(z.name)} <small>${Math.round(z[1] * faktor)} g</small>`;
  const d = ZUTATEN[z[0]], g = z[1] * faktor, merk = d[8] || "";
  if (d[5]) {
    const st = g / d[5], ganz = /\bg\b/.test(merk), n = ganz ? Math.max(1, Math.round(st)) : Math.max(.5, Math.round(st * 2) / 2);
    const zahl = n === .5 ? "½" : Number.isInteger(n) ? String(n) : `${Math.floor(n)}½`;
    if (/EL|TL|Messlöffel|Dose|Scheibe|Kugel/.test(d[6]) || ganz || st >= .75) return `${zahl} ${esc(n > 1 ? d[7] : d[6])} <small>${Math.round(g)} g</small>`;
  }
  const r = g >= 200 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5 || Math.round(g);
  return `${r} ${/ml/.test(merk) ? "ml" : "g"} ${esc(d[0])}`;
}
let rzReiter = "zutaten", rzAbgewaehlt = new Set();
function rezeptOeffnen(r, f = 1) {
  if (!r) return;
  rzOffen = r; rzF = f; rzReiter = "zutaten"; rzAbgewaehlt = new Set();
  rzPers = (r.t || []).includes("vorbereiten") && r.port > 1 ? Math.min(r.port, 4) : 1;   // Meal-Prep: gleich für mehrere Tage
  rezeptZeichnen(); oeffne("#d-rezept"); $("#d-rezept").scrollTop = 0;
  if (r.gross && !r.detail) detailLaden(r).then(() => { if (rzOffen === r) { rzAbgewaehlt = vorratZeilen(r); rezeptZeichnen(); } })
    .catch(() => { if (rzOffen === r) $("#rz-d-zutaten").innerHTML = `<li>Konnte das Rezept nicht laden. Internet an?</li>`; });
  else rzAbgewaehlt = vorratZeilen(r);
  if (!r.gross || r.detail) rezeptZeichnen();
}
// eigene App-Rezepte: Zutaten-ID → Name in der großen Tabelle (damit gleiche Zutaten im Einkaufswagen zusammenkommen)
const EIGEN_SCHLUESSEL = { haehnchen: "hähnchenbrust", pute: "putenbrust", milch: "milch fettarm", joghurt: "joghurt fettarm", broetchen: "brötchen", wrap: "tortilla",
  oel: "öl", bruehe: "brühe", tomatendose: "dosentomaten", passata: "passierte tomaten", kidney: "kidneybohnen", champignons: "pilze", pfannengemuese: "gemüse",
  kirschtomaten: "tomate", huettenkaese: "hüttenkäse", frischkaese: "frischkäse", erdnussmus: "nussmus", putenaufschnitt: "kochschinken", fischstaebchen: "fischstäbchen", whey: "eiweißpulver" };
// Zutatenzeilen einheitlich: Text, Menge, Einheit, Schlüssel, Gang, Vorrat
function rezeptZeilen(r, faktor) {
  if (r.gross) {
    const k = sammlungKopf || {}, vorrat = new Set(k.vorrat || [...VORRAT_STANDARD]);
    return (r.detail?.z || []).map(z => {
      const [n, einheit, text, key] = z, kopf = n == null && /:$/.test(text);
      return { kopf, html: kopf ? `<b>${esc(text)}</b>` : zeileText(z, faktor), n: n == null ? null : n * faktor, einheit, text, key: key || "",
        gang: k.gang?.[key] ?? 10, vorrat: !kopf && (vorrat.has(key) || (!n && !key)) };
    });
  }
  return r.z.map(z => {
    if (typeof z === "string") return { html: esc(z), n: null, einheit: "", text: z, key: "salz", gang: 7, vorrat: true };
    if (z.w) return { html: mengeText(z, faktor), n: Math.round(z[1] * faktor), einheit: "g", text: z.name, key: "", gang: 10, vorrat: false };
    const d = ZUTATEN[z[0]], g = z[1] * faktor, ganz = /\bg\b/.test(d[8] || ""), ml = /ml/.test(d[8] || "");
    const stueck = d[5] && ganz ? Math.max(1, Math.round(g / d[5])) : null;
    return { html: mengeText(z, faktor), n: stueck ?? Math.round(g), einheit: stueck ? "" : ml ? "ml" : "g", text: stueck ? (stueck > 1 ? d[7] : d[6]) : d[0],
      key: EIGEN_SCHLUESSEL[z[0]] || z[0], gang: ZUTAT_GANG[z[0]] ?? 10, vorrat: ZUTAT_VORRAT.has(z[0]) };
  });
}
const vorratZeilen = r => new Set(rezeptZeilen(r, 1).map((z, i) => z.vorrat ? i : -1).filter(i => i >= 0));
function reiterZeigen(t) {
  rzReiter = t;
  $$("[data-rz-reiter]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rzReiter === t)));
  $$("[data-rz-teil]").forEach(x => x.hidden = x.dataset.rzTeil !== t);
}
$$("[data-rz-reiter]").forEach(b => b.onclick = () => reiterZeigen(b.dataset.rzReiter));
$("#rz-d-x").onclick = () => $("#d-rezept").close();
// Menge aus der Quelle umrechnen und hübsch schreiben
function zahlSchoen(n, einheit) {
  if (/^(g|kg|ml|l|gramm)$/i.test(einheit) && n >= 10) return tausender(n >= 200 ? Math.round(n / 10) * 10 : Math.round(n / 5) * 5);
  const v = Math.round(n * 4) / 4 || Math.round(n * 100) / 100, g = Math.floor(v), rest = v - g, b = { .25: "¼", .5: "½", .75: "¾" }[rest];
  return b ? (g ? `${g}${b}` : b) : zahlDe(v);
}
function zeileText(z, faktor) {
  const [n, einheit, text] = z;
  if (n == null) return /:$/.test(text) ? `<b>${esc(text)}</b>` : esc(text);
  return `${zahlSchoen(n * faktor, einheit)} ${esc(einheit)} ${esc(text)}`.replace(/\s+/g, " ");
}
function rezeptZeichnen() {
  const r = rzOffen, w = rezeptWerte(r), { ziel, heute } = restHeute(), dazu = {};
  for (const f of FELDER) dazu[f] = w[f] * rzF;
  // Bild
  const b = bildVon(r), img = $("#rz-d-img");
  $("#rz-d-bild").classList.toggle("ohne", !b);
  if (b) { if (img.getAttribute("src") !== b.src) { img.removeAttribute("src"); img.src = b.src; } img.hidden = false; }
  else { img.hidden = true; img.removeAttribute("src"); }
  img.onerror = () => { img.hidden = true; $("#rz-d-bild").classList.add("ohne"); };
  $("#rz-d-bildtext").innerHTML = b ? `${b.text ? esc(b.text) + " · " : ""}<a href="${esc(b.seite)}" target="_blank" rel="noopener">Foto: Koch-Wiki</a>` : "";
  $("#rz-d-ic").textContent = r.ic || "🍽️";
  $("#rz-d-name").textContent = r.n;
  $("#rz-d-info").textContent = [r.min ? (r.min >= 120 ? `${zahlDe(Math.round(r.min / 30) / 2)} Stunden` : `${r.min} Minuten`) : "", istVegetarisch(r) ? "vegetarisch" : "", (r.t || []).includes("vorbereiten") ? "gut zum Vorkochen" : "", r.suess ? "süß" : "", r.ki ? "von der KI, Werte geschätzt" : ""].filter(Boolean).join(" · ");
  $("#rz-d-kurz").innerHTML = `<b>${tausender(dazu.kcal)} kcal</b> · ${Math.round(dazu.eiweiss)} g Eiweiß · ${Math.round(dazu.kh)} g KH · ${Math.round(dazu.fett)} g Fett <span class="leise">(${anteilText(rzF)})</span>`;
  // Nährwerte
  $("#rz-d-werte").innerHTML = [["kcal", "kcal", ""], ["eiweiss", "Eiweiß", " g"], ["kh", "Kohlenhydr.", " g"], ["fett", "Fett", " g"]]
    .map(([f, n, e]) => `<div><b>${tausender(dazu[f])}<small>${e}</small></b><span>${n}</span></div>`).join("");
  $("#rz-d-f").textContent = anteilText(rzF);
  $("#rz-d-tag").innerHTML = ziel.kcal ? `<p class="block-titel">So sieht dein Tag danach aus</p>${restBalken(heute, ziel, dazu)}` : "";
  // Zutaten mit Häkchen für den Einkaufswagen
  $("#rz-d-pers").textContent = rzPers;
  $("#rz-d-zutaten-titel").textContent = rzPers === 1 ? "Zutaten für deine Portion" : `Zutaten für ${rzPers} Portionen`;
  const faktor = rzF * rzPers / (r.port || 1), zeilen = rezeptZeilen(r, faktor);
  $("#rz-d-zutaten").classList.add("einspaltig");
  if (r.gross && !r.detail) $("#rz-d-zutaten").innerHTML = `<li><span class="lade"></span> Lade Rezept …</li>`;
  else $("#rz-d-zutaten").innerHTML = zeilen.map((z, i) => z.kopf ? `<li class="kopf">${z.html}</li>`
    : `<li><label><input type="checkbox" data-wahl="${i}" ${rzAbgewaehlt.has(i) ? "" : "checked"}><span>${z.html}${z.vorrat ? ' <small class="vorrat">Vorrat</small>' : ""}</span></label></li>`).join("");
  $$("[data-wahl]").forEach(c => c.onchange = () => { const i = +c.dataset.wahl; c.checked ? rzAbgewaehlt.delete(i) : rzAbgewaehlt.add(i); wagenKnopf(); });
  wagenKnopf();
  // Schritte
  const schritte = r.gross ? (r.detail?.s || []) : r.s;
  $("#rz-d-schritte").innerHTML = schritte.map(x => x.startsWith("▸ ") ? `<li class="zwischen">${esc(x.slice(2))}</li>` : `<li>${esc(x)}</li>`).join("") || (r.gross ? `<li><span class="lade"></span> Lade …</li>` : "");
  reiterZeigen(rzReiter);
  // Hinweis und Quelle
  $("#rz-d-quelle").innerHTML = "";
  if (r.gross) {
    const d = r.detail;
    $("#rz-d-hinweis").textContent = [...(d?.hw || []), `Im Original für ${r.port} ${r.port === 1 ? "Portion" : "Portionen"}. Nährwerte von der App aus den Zutaten geschätzt (Richtwerte).`].join(" ");
    if (d) { const q = sammlungKopf?.quellen?.[d.q] || ["Koch-Wiki", "https://www.kochwiki.org/wiki/", "CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/de/"];
      $("#rz-d-quelle").innerHTML = `Quelle: <a href="${q[1]}${encodeURIComponent(d.qt.replace(/ /g, "_"))}" target="_blank" rel="noopener">${q[0]}: „${esc(d.qt.replace(/^Kochbuch\/ /, ""))}“</a> von den Autorinnen und Autoren dort, Lizenz <a href="${q[3]}" target="_blank" rel="noopener">${q[2]}</a>. Mengen umgerechnet, Nährwerte ergänzt.`; }
  } else {
    $("#rz-d-hinweis").textContent = r.hinweis || "Nährwerte aus den Zutaten berechnet (Richtwerte, roh gewogen).";
    if (b) $("#rz-d-quelle").innerHTML = `Rezept aus der App. Foto aus dem <a href="${esc(b.seite)}" target="_blank" rel="noopener">Koch-Wiki</a> (CC BY-SA).`;
  }
}
function wagenKnopf() {
  const zeilen = rzOffen ? rezeptZeilen(rzOffen, 1).filter((z, i) => !z.kopf && !rzAbgewaehlt.has(i)) : [];
  const k = $("#rz-d-wagen"); k.disabled = !zeilen.length;
  k.textContent = zeilen.length ? `🛒 ${zeilen.length} ${zeilen.length === 1 ? "Zutat" : "Zutaten"} in den Einkaufswagen` : "🛒 Nichts ausgewählt";
}
$("#rz-d-wagen").onclick = () => {
  const r = rzOffen, faktor = rzF * rzPers / (r.port || 1);
  const posten = rezeptZeilen(r, faktor).filter((z, i) => !z.kopf && !rzAbgewaehlt.has(i));
  if (!posten.length) return;
  einkaufDazu(posten, r.n + (rzPers > 1 ? ` (${rzPers} Port.)` : ""));
};
const FAKTOREN = [.5, .75, 1, 1.25, 1.5, 1.75, 2];
$("#rz-d-fminus").onclick = () => { rzF = FAKTOREN[Math.max(0, FAKTOREN.indexOf(rzF) - 1)] ?? 1; rezeptZeichnen(); };
$("#rz-d-fplus").onclick = () => { rzF = FAKTOREN[Math.min(FAKTOREN.length - 1, FAKTOREN.indexOf(rzF) + 1)] ?? 1; rezeptZeichnen(); };
$("#rz-d-minus").onclick = () => { rzPers = Math.max(1, rzPers - 1); rezeptZeichnen(); };
$("#rz-d-plus").onclick = () => { rzPers = Math.min(8, rzPers + 1); rezeptZeichnen(); };
$("#rz-d-zu").onclick = () => $("#d-rezept").close();
$("#rz-d-eintragen").onclick = () => {
  const r = rzOffen, w = rezeptWerte(r), pro = {};
  for (const f of FELDER) pro[f] = w[f] * rzF;
  $("#d-rezept").close();
  eintragBogen({ name: r.n, menge: 1, einheit: "Portion", pro, mahlzeit: rzMahlzeit || mahlzeitJetzt(), quelle: "rezept",
    schnell: [["½ Portion", .5], ["1 Portion", 1], ["1½", 1.5], ["2 Portionen", 2]], text: `Rezept aus der App – ${anteilText(rzF)} wie vorgeschlagen.` });
};
$("#rz-d-gericht").onclick = () => {
  const r = rzOffen, w = rezeptWerte(r);
  aktion({ typ: "gericht", gericht: { id: neueId(), name: r.n.slice(0, 60), rezept: r.ki ? undefined : r.n, f: rzF, kcal: rund(w.kcal * rzF), eiweiss: rund(w.eiweiss * rzF, 1), kh: rund(w.kh * rzF, 1), fett: rund(w.fett * rzF, 1),
    zutaten: r.gross ? (r.detail?.z || []).filter(z => z[0] != null).map(z => z[2].slice(0, 40)).slice(0, 12) : r.z.filter(z => typeof z !== "string").map(z => z.w ? z.name : ZUTATEN[z[0]][0]) } });
  toast(`„${r.n}“ ist jetzt bei „Meine Gerichte“`);
};
$("#rz-d-teilen").onclick = async () => {
  const r = rzOffen, faktor = rzF * rzPers / (r.port || 1);
  const ent = t => t.replace(/<\/?small>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const zeilen = r.gross ? (r.detail?.z || []).map(z => (z[0] == null && /:$/.test(z[2]) ? "" : "• ") + ent(zeileText(z, faktor))) : r.z.filter(z => typeof z !== "string").map(z => "• " + ent(mengeText(z, faktor)));
  const text = `${r.n} (${rzPers} ${rzPers === 1 ? "Portion" : "Portionen"})\n` + zeilen.join("\n");
  try { if (navigator.share) await navigator.share({ title: "Einkaufsliste", text }); else { await navigator.clipboard.writeText(text); toast("Einkaufsliste kopiert"); } }
  catch (e) { if (e.name !== "AbortError") { try { await navigator.clipboard.writeText(text); toast("Einkaufsliste kopiert"); } catch { toast("Teilen ging nicht"); } } }
};

/* ---------- Eigene Idee von der KI (wie GetYourMacros: Gericht passend zum Rest, gern aus dem, was da ist) */
$("#rz-ki").onclick = async () => {
  if (!laden("lz_gemini_key", "")) { toast("Dafür brauchst du einmal den kostenlosen Gemini-Schlüssel"); return kiSchluesselBogen(); }
  const m = rzMahlzeit || mahlzeitJetzt(), t = mahlzeitZiel(m), vorrat = $("#rz-vorrat").value.trim().slice(0, 200), veg = rzFilter.includes("vegetarisch");
  const name = MAHLZEITEN.find(x => x[0] === m)[1];
  const auftrag = `Du bist Koch und Ernährungscoach für eine Fitness-App in Deutschland. Erfinde EIN einfaches Gericht als ${name} für 1 Person, das möglichst genau passt:
ungefähr ${Math.round(t.kcal)} kcal, mindestens ${Math.round(t.eiweiss)} g Eiweiß, ungefähr ${Math.round(t.kh)} g Kohlenhydrate und ${Math.round(t.fett)} g Fett.
${vorrat ? `Nutze vor allem diese Zutaten (Gewürze, Öl, Salz sind da): ${vorrat}.` : "Zutaten aus einem normalen deutschen Supermarkt."}${veg ? " Vegetarisch." : ""}${rzFilter.includes("schnell") ? " Höchstens 15 Minuten." : " Höchstens 30 Minuten."}
Gib für jede Zutat die Menge in Gramm (roh) und ihre Nährwerte für genau diese Menge an. Schritte kurz und klar, auf Deutsch.
Antworte nur mit JSON: {"name":"","minuten":0,"zutaten":[{"name":"","gramm":0,"kcal":0,"eiweiss":0,"kh":0,"fett":0}],"schritte":[""],"hinweis":"ein kurzer Satz"}`;
  const knopf = $("#rz-ki"); knopf.disabled = true; knopf.innerHTML = '<span class="lade"></span>Denkt nach …';
  try {
    const j = await gemini([{ text: auftrag }]);
    const zutaten = (Array.isArray(j.zutaten) ? j.zutaten : []).slice(0, 20).map(x => {
      const z = [null, zahl(x.gramm, 0, 3000)]; z.name = String(x.name || "Zutat").slice(0, 60);
      z.w = [zahl(x.kcal, 0, 5000), zahl(x.eiweiss, 0, 500), zahl(x.kh, 0, 800), zahl(x.fett, 0, 500)]; return z;
    });
    if (!zutaten.length) throw new Error("antwort");
    const r = { id: "ki-" + Date.now(), n: String(j.name || "Idee der KI").slice(0, 80), ic: "✨", m: [m], min: zahl(j.minuten, 1, 240) || 20, port: 1, t: [], ki: true,
      veg, z: [...zutaten, "Salz, Pfeffer, Gewürze nach Geschmack"], s: (Array.isArray(j.schritte) ? j.schritte : []).slice(0, 10).map(s => String(s).slice(0, 300)),
      hinweis: (j.hinweis ? String(j.hinweis).slice(0, 200) + " " : "") + "Werte von der KI geschätzt – prüf die Mengen kurz." };
    rezeptOeffnen(r, 1);
  } catch (e) { toast(KI_FEHLER[e.message] || "Das hat nicht geklappt."); }
  knopf.disabled = false; knopf.textContent = "Rezept erfinden lassen";
};
