// Evento del pianificatore creato da scripts/gen_pianifica.py --nuovo il 2026-11-26, si completa a mano (schema in pianifica/LEGGIMI.md).
window.PIANIFICA_EVENTO = {
  "id": "trail-of-the-southern-oasis-2027",
  "nome": "Trail of the Southern Oasis",
  "edizione": "2027",
  "lingue": ["it", "en"],
  "lingua_predefinita": "it",
  "chiavi": {"prefisso": "tso27-", "lingua": "tso27-lang", "percorso_preferito": "tso27-route"},
  "testi": {"intro": {}, "fonte_servizi": {}},
  "giorni": {"min": 5, "max": 13},
  "acqua": "bottiglia",
  "stay22": {"aid": "adventurelabsrl", "campaign": "marocco", "provider": "booking"},
  "date": {"partenza_min": "2027-03-21", "partenza_max": "2027-03-21", "ultimo_giorno": "2027-04-02", "avviso_oltre": {"it": "La festa dei finisher a Sidi Ifni è il 2 aprile.", "en": "The finisher party in Sidi Ifni is on 2 April."}},
  "tratti": {
    "strada": {"gpx": "../gpx/strada.gpx", "km": 2060, "dplus": 15950, "nome": {"it": "Su strada", "en": "Road"}}
  },
  "paesaggi": [
    {"tratto": "strada", "da": 0, "a": 55, "nome": {"it": "La costa di Nador e la piana", "en": "The Nador coast and the plain"}, "testo": {"it": "Si parte dal Mediterraneo, dalla laguna di Nador. Strada facile fra campi e paesi, con traffico vicino alla città.", "en": "You start from the Mediterranean, by the Nador lagoon. Easy road through fields and villages, with traffic near the city."}},
    {"tratto": "strada", "da": 55, "a": 125, "nome": {"it": "I monti Beni Snassen", "en": "The Beni Snassen mountains"}, "testo": {"it": "La prima salita vera, fino a Tafoughalt a quasi 900 m, fra boschi e gole calcaree. È l'ultimo verde per molti giorni. Poi si scende verso El Aïoun.", "en": "The first real climb, up to Tafoughalt at almost 900 m, through woods and limestone gorges. It is the last green for many days. Then down towards El Aïoun."}},
    {"tratto": "strada", "da": 125, "a": 410, "nome": {"it": "Gli altipiani dell'Orientale", "en": "The high plateaus of the Oriental"}, "testo": {"it": "Steppa aperta fra 900 e 1.400 m, rettilinei lunghi e pochi paesi lontani fra loro. Jerada è una vecchia città mineraria, poi Aïn Bni Mathar, Tendrara e Bouarfa. Il vento qui decide la giornata.", "en": "Open steppe between 900 and 1,400 m, long straights and few villages far apart. Jerada is an old mining town, then Aïn Bni Mathar, Tendrara and Bouarfa. Here the wind decides your day."}},
    {"tratto": "strada", "da": 410, "a": 655, "nome": {"it": "Il pre-Sahara fino allo Ziz", "en": "The pre-Sahara to the Ziz"}, "testo": {"it": "Da Bouarfa si scende nel deserto di pietra. Bouanane e Boudnib sono oasi sul fiume Guir, in mezzo c'è poco o niente. Si arriva a Meski, sulla valle dello Ziz.", "en": "From Bouarfa you drop into the stone desert. Bouanane and Boudnib are oases on the Guir river, with little or nothing in between. You reach Meski, on the Ziz valley."}},
    {"tratto": "strada", "da": 655, "a": 800, "nome": {"it": "La valle dello Ziz e le dune di Merzouga", "en": "The Ziz valley and the Merzouga dunes"}, "testo": {"it": "Un nastro di palme lungo il fiume, poi Erfoud e il Tafilalet. A Merzouga la strada passa sotto le grandi dune dell'Erg Chebbi. Tanti paesi e tanti posti per dormire, è il tratto più turistico.", "en": "A ribbon of palms along the river, then Erfoud and the Tafilalet. At Merzouga the road runs below the great dunes of Erg Chebbi. Many villages and many places to sleep, this is the most touristy stretch."}},
    {"tratto": "strada", "da": 800, "a": 895, "nome": {"it": "Da Rissani ad Alnif", "en": "From Rissani to Alnif"}, "testo": {"it": "Piana desertica larga, con le creste scure all'orizzonte. Poco traffico e pochi servizi fino ad Alnif.", "en": "A wide desert plain, with dark ridges on the horizon. Little traffic and few services until Alnif."}},
    {"tratto": "strada", "da": 895, "a": 1060, "nome": {"it": "Il Jbel Saghro", "en": "Jbel Saghro"}, "testo": {"it": "Il tetto del percorso. Si sale nella montagna vulcanica del Saghro fino a circa 2.300 m, passando da Ikniouen, poi lunga discesa su N'Kob. In quota fa freddo anche a fine marzo.", "en": "The roof of the route. You climb into the volcanic Saghro range up to about 2,300 m, through Ikniouen, then a long descent to N'Kob. It is cold up high even in late March."}},
    {"tratto": "strada", "da": 1060, "a": 1160, "nome": {"it": "La valle del Drâa", "en": "The Drâa valley"}, "testo": {"it": "Palmeti e villaggi di terra lungo il fiume Drâa, fino a Zagora. Acqua, cibo e letti non mancano.", "en": "Palm groves and earthen villages along the Drâa river, down to Zagora. Water, food and beds are easy to find."}},
    {"tratto": "strada", "da": 1160, "a": 1295, "nome": {"it": "Da Zagora a Foum Zguid", "en": "From Zagora to Foum Zguid"}, "testo": {"it": "Uno dei tratti più isolati. Deserto aperto ai piedi del Jbel Bani, con pochissimi paesi. Conviene partire con le borracce piene.", "en": "One of the most remote stretches. Open desert at the foot of Jbel Bani, with very few villages. Start with full bottles."}},
    {"tratto": "strada", "da": 1295, "a": 1480, "nome": {"it": "Le oasi del Bani, Tissint e Tata", "en": "The Bani oases, Tissint and Tata"}, "testo": {"it": "La strada corre lungo la catena del Bani, da un'oasi all'altra. Tissint, Tata e Akka sono i punti dove fermarsi. Di giorno è la parte più calda.", "en": "The road follows the Bani range, from one oasis to the next. Tissint, Tata and Akka are the places to stop. By day this is the hottest part."}},
    {"tratto": "strada", "da": 1480, "a": 1600, "nome": {"it": "L'Anti-Atlante e Tafraout", "en": "The Anti-Atlas and Tafraout"}, "testo": {"it": "Si lascia il deserto e si sale nell'Anti-Atlante, oltre i 1.500 m. Si arriva a Tafraout, fra i graniti rosa e la valle degli Ammelne.", "en": "You leave the desert and climb into the Anti-Atlas, above 1,500 m. You reach Tafraout, among pink granite and the Ammelne valley."}},
    {"tratto": "strada", "da": 1600, "a": 1720, "nome": {"it": "Giù dall'Anti-Atlante", "en": "Down from the Anti-Atlas"}, "testo": {"it": "Ancora montagna, poi una lunga discesa verso sud fino alle oasi ai piedi dei monti.", "en": "More mountains, then a long descent south to the oases at the foot of the range."}},
    {"tratto": "strada", "da": 1720, "a": 1975, "nome": {"it": "Il pre-Sahara occidentale", "en": "The western pre-Sahara"}, "testo": {"it": "Fam El Hisn, Assa e Guelmim, la porta del Sahara. Piana arida, rettilinei e paesi lontani fra loro. Il vento può girare a favore o contro.", "en": "Fam El Hisn, Assa and Guelmim, the gateway to the Sahara. Arid plain, long straights and villages far apart. The wind can help or hurt."}},
    {"tratto": "strada", "da": 1975, "a": 2060, "nome": {"it": "Verso l'Atlantico", "en": "Towards the Atlantic"}, "testo": {"it": "Le ultime colline e l'aria che cambia. Si scende sull'oceano a Sidi Ifni, spesso con la foschia del mare.", "en": "The last hills and a change in the air. You drop to the ocean at Sidi Ifni, often in sea mist."}}
  ],
  "agganci": {},
  "trasferimenti": {},
  "scelte": {"base": [{"id": "strada", "nome": {"it": "Su strada", "en": "Road"}, "giorni": 9}], "varianti": []},
  "percorsi": {"strada": {"pezzi": [{"tratto": "strada"}]}},
  "anello": null,
  "dormire": ["H", "C", "R", "V"],
  "punti_evento": {},
  "note": {},
  "zone": [],
  "soste": [],
  "partner": []
};
